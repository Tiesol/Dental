import {
  AccesoDenegadoACitaError,
  OdontogramaFueraDeAtencionError,
  OdontogramaInvalidoError,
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

  describe('historial', () => {
    it('trae los odontogramas del paciente de la cita hasta esa cita', async () => {
      const historial = [{ id: 'o2' }, { id: 'o1' }];
      appointments.findOne.mockResolvedValue({ id: 'c1', horaInicio, paciente: { id: 'p1' } });
      repository.findByPatientUntil.mockResolvedValue(historial);

      const resultado = await service.historial('c1', odontologo);

      expect(resultado).toBe(historial);
      expect(appointments.findOne).toHaveBeenCalledWith('c1', odontologo);
      expect(repository.findByPatientUntil).toHaveBeenCalledWith('p1', horaInicio);
    });

    it('quien no puede ver la cita no ve su historial', async () => {
      appointments.findOne.mockRejectedValue(new AccesoDenegadoACitaError());

      await expect(service.historial('c1', odontologo)).rejects.toThrow(AccesoDenegadoACitaError);

      expect(repository.findByPatientUntil).not.toHaveBeenCalled();
    });
  });

  describe('guardar', () => {
    it('guarda los hallazgos validados de una cita en atención', async () => {
      const guardado = { id: 'o1' };
      appointments.findOne.mockResolvedValue({ id: 'c1', estado: 'EN_ATENCION' });
      repository.save.mockResolvedValue(guardado);

      const resultado = await service.guardar(
        'c1',
        [
          { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
          { pieza: 18, tipo: 'AUSENTE' },
        ],
        odontologo,
      );

      expect(resultado).toBe(guardado);
      expect(repository.save).toHaveBeenCalledWith('c1', [
        { pieza: 18, superficie: null, tipo: 'AUSENTE' },
        { pieza: 36, superficie: 'OCLUSAL', tipo: 'CARIES' },
      ]);
    });

    it('no guarda nada fuera de la atención', async () => {
      appointments.findOne.mockResolvedValue({ id: 'c1', estado: 'FINALIZADA' });

      await expect(service.guardar('c1', [], odontologo)).rejects.toThrow(
        OdontogramaFueraDeAtencionError,
      );

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('no guarda nada si algún hallazgo es inválido', async () => {
      appointments.findOne.mockResolvedValue({ id: 'c1', estado: 'EN_ATENCION' });

      await expect(
        service.guardar('c1', [{ pieza: 19, tipo: 'AUSENTE' }], odontologo),
      ).rejects.toThrow(OdontogramaInvalidoError);

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('otro odontólogo no guarda en una cita que no es suya', async () => {
      appointments.findOne.mockRejectedValue(new AccesoDenegadoACitaError());

      await expect(service.guardar('c1', [], odontologo)).rejects.toThrow(AccesoDenegadoACitaError);

      expect(repository.save).not.toHaveBeenCalled();
    });
  });
});
