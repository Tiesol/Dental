import {
  AppointmentAccessDeniedError,
  OdontogramNotInProgressError,
  InvalidOdontogramError,
} from '../../common/errors/domain-error';
import { AppointmentsService } from '../appointments/appointments.service';
import { OdontogramsRepository } from './odontograms.repository';
import { OdontogramsService } from './odontograms.service';

describe('OdontogramsService', () => {
  const odontologo = {
    userId: 'u-d1',
    email: 'laura@clinica.com',
    role: 'ODONTOLOGO' as const,
    dentistId: 'd1',
  };
  const horaInicio = new Date('2026-11-10T13:00:00.000Z');
  const repository = { findByPatientUntil: jest.fn(), save: jest.fn() };
  const appointments = { findOne: jest.fn() };
  const service = new OdontogramsService(
    repository as unknown as OdontogramsRepository,
    appointments as unknown as AppointmentsService,
  );

  beforeEach(() => jest.resetAllMocks());

  describe('history', () => {
    it('trae los odontogramas del paciente de la cita hasta esa cita', async () => {
      const history = [{ id: 'o2' }, { id: 'o1' }];
      appointments.findOne.mockResolvedValue({ id: 'c1', horaInicio, paciente: { id: 'p1' } });
      repository.findByPatientUntil.mockResolvedValue(history);

      const result = await service.history('c1', odontologo);

      expect(result).toBe(history);
      expect(appointments.findOne).toHaveBeenCalledWith('c1', odontologo);
      expect(repository.findByPatientUntil).toHaveBeenCalledWith('p1', horaInicio);
    });

    it('quien no puede ver la cita no ve su historial', async () => {
      appointments.findOne.mockRejectedValue(new AppointmentAccessDeniedError());

      await expect(service.history('c1', odontologo)).rejects.toThrow(AppointmentAccessDeniedError);

      expect(repository.findByPatientUntil).not.toHaveBeenCalled();
    });
  });

  describe('save', () => {
    it('guarda los hallazgos validados de una cita en atención', async () => {
      const saved = { id: 'o1' };
      appointments.findOne.mockResolvedValue({ id: 'c1', estado: 'EN_ATENCION' });
      repository.save.mockResolvedValue(saved);

      const result = await service.save(
        'c1',
        [
          { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
          { pieza: 18, tipo: 'AUSENTE' },
        ],
        odontologo,
      );

      expect(result).toBe(saved);
      expect(repository.save).toHaveBeenCalledWith('c1', [
        { pieza: 18, superficie: null, tipo: 'AUSENTE' },
        { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
      ]);
    });

    it('no guarda nada fuera de la atención', async () => {
      appointments.findOne.mockResolvedValue({ id: 'c1', estado: 'FINALIZADA' });

      await expect(service.save('c1', [], odontologo)).rejects.toThrow(
        OdontogramNotInProgressError,
      );

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('no guarda nada si algún hallazgo es inválido', async () => {
      appointments.findOne.mockResolvedValue({ id: 'c1', estado: 'EN_ATENCION' });

      await expect(
        service.save('c1', [{ pieza: 19, tipo: 'AUSENTE' }], odontologo),
      ).rejects.toThrow(InvalidOdontogramError);

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('otro odontólogo no guarda en una cita que no es suya', async () => {
      appointments.findOne.mockRejectedValue(new AppointmentAccessDeniedError());

      await expect(service.save('c1', [], odontologo)).rejects.toThrow(
        AppointmentAccessDeniedError,
      );

      expect(repository.save).not.toHaveBeenCalled();
    });
  });
});
