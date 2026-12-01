import { useCallback, useState } from 'react';
import { appointmentsApi } from '@/api/endpoints/appointments';
import { dentistsApi } from '@/api/endpoints/dentists';
import type { AppointmentResponse, AppointmentStatus } from '@/api/types';
import { useAuth } from '@/features/auth';
import { useAppointmentNotices } from '@/features/tiempo-real';
import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorMessage } from '@/shared/components/ErrorMessage';
import { EstadoCitaBadge } from '@/shared/components/EstadoCitaBadge';
import { LoadingState } from '@/shared/components/LoadingState';
import { PageHeader } from '@/shared/components/PageHeader';
import { Pagination } from '@/shared/components/Pagination';
import { Select, type SelectOption } from '@/shared/components/Select';
import { useLoader } from '@/shared/hooks/useLoader';
import { useConfirm } from '@/shared/hooks/useConfirm';
import { usePagination } from '@/shared/hooks/usePagination';
import { formatDate, formatTimeRange } from '@/shared/lib/dates';
import { allowedActions, statusLabel } from '@/shared/lib/appointment-status';

const STATUSES: AppointmentStatus[] = [
  'PENDIENTE',
  'CONFIRMADA',
  'EN_ATENCION',
  'FINALIZADA',
  'CANCELADA',
];
const STATUS_OPTIONS: SelectOption<AppointmentStatus | ''>[] = [
  { value: '', label: 'Todos' },
  ...STATUSES.map((value) => ({ value, label: statusLabel(value) })),
];

type Processing = { appointmentId: string; action: 'confirmar' | 'cancelar' };

// Todas las citas (ADMIN): filtros, confirmar y cancelar. Los filtros y las páginas los aplica el
// backend; un filtro nuevo vuelve a la primera página.
export function AdminCitasPage() {
  const { user } = useAuth();
  const [date, setDate] = useState('');
  const [status, setStatus] = useState<AppointmentStatus | ''>('');
  const [dentistId, setDentistId] = useState('');
  const [processing, setProcessing] = useState<Processing | null>(null);
  const [actionError, setActionError] = useState('');
  const { confirm, dialog } = useConfirm();

  const loadAppointments = useCallback(
    (page: number, signal: AbortSignal) =>
      appointmentsApi.all(
        {
          fecha: date || undefined,
          estado: status || undefined,
          dentistId: dentistId || undefined,
          page,
        },
        signal,
      ),
    [date, status, dentistId],
  );
  const loadDentists = useCallback((signal: AbortSignal) => dentistsApi.allAdmin(signal), []);
  const { state: appointments, goTo, reload, update } = usePagination(loadAppointments);
  // Cualquier cambio en una cita puede moverla de página o de filtro: se pide de nuevo la actual.
  useAppointmentNotices(reload);
  const { state: dentists } = useLoader(loadDentists);

  const dentistOptions: SelectOption<string>[] = [
    { value: '', label: 'Todos' },
    ...(dentists.status === 'ok'
      ? dentists.data.map((d) => ({ value: d.id, label: d.nombre }))
      : []),
  ];

  // Solo cambia la cita afectada, con la respuesta del backend. Si falla, la cita pudo haber
  // cambiado por otro lado y se vuelve a pedir la lista para mostrar su estado real.
  const run = async (targetId: Processing, action: () => Promise<AppointmentResponse>) => {
    setActionError('');
    setProcessing(targetId);
    try {
      const updated = await action();
      update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setActionError((err as Error).message);
      reload();
    } finally {
      setProcessing(null);
    }
  };

  const cancel = async (appointment: AppointmentResponse) => {
    const ok = await confirm({
      title: '¿Cancelar esta cita?',
      message: `${appointment.paciente.nombre} ${appointment.paciente.apellido} perderá su horario, que quedará disponible.`,
      confirmLabel: 'Cancelar cita',
      cancelLabel: 'Volver',
    });
    if (ok) {
      await run({ appointmentId: appointment.id, action: 'cancelar' }, () =>
        appointmentsApi.cancel(appointment.id),
      );
    }
  };

  const inProgress = (appointmentId: string, action: Processing['action']) =>
    processing?.appointmentId === appointmentId && processing.action === action;

  return (
    <div className="page">
      <PageHeader title="Citas" description="Todas las citas de la clínica." />

      <section className="card card-flush">
        <div className="filters">
          <DateField
            label="Fecha"
            value={date}
            onChange={setDate}
            clearable
            fieldClassName="field-filter"
          />
          <Select
            variant="filter"
            label="Estado"
            value={status}
            options={STATUS_OPTIONS}
            onChange={setStatus}
          />
          <Select
            variant="filter"
            label="Odontólogo"
            value={dentistId}
            options={dentistOptions}
            onChange={setDentistId}
          />
        </div>

        {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
        {appointments.status === 'cargando' && <LoadingState />}
        {appointments.status === 'error' && <ErrorMessage>{appointments.message}</ErrorMessage>}
        {appointments.status === 'ok' && appointments.page.total === 0 && (
          <EmptyState title="No hay citas con estos filtros" />
        )}
        {appointments.status === 'ok' && appointments.page.items.length > 0 && (
          <div className="table-scroll" aria-busy={appointments.refreshing}>
            <table>
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Odontólogo</th>
                  <th>Servicio</th>
                  <th>Fecha y horario</th>
                  <th>Estado</th>
                  <th>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {appointments.page.items.map((appointment) => {
                  const actions = user ? allowedActions(appointment.estado, user.role) : [];
                  const busy = processing?.appointmentId === appointment.id;
                  return (
                    <tr key={appointment.id} data-testid={`cita-${appointment.id}`}>
                      <td className="cell-primary">
                        {appointment.paciente.nombre} {appointment.paciente.apellido}
                      </td>
                      <td>{appointment.odontologo.nombre}</td>
                      <td>{appointment.servicio.nombre}</td>
                      <td>
                        {formatDate(appointment.horaInicio)}
                        <br />
                        {formatTimeRange(appointment.horaInicio, appointment.horaFin)}
                      </td>
                      <td>
                        <EstadoCitaBadge status={appointment.estado} />
                      </td>
                      <td>
                        <div className="actions">
                          {actions.includes('confirmar') && (
                            <Button
                              loading={inProgress(appointment.id, 'confirmar')}
                              disabled={busy}
                              onClick={() =>
                                void run(
                                  { appointmentId: appointment.id, action: 'confirmar' },
                                  () => appointmentsApi.changeStatus(appointment.id, 'CONFIRMADA'),
                                )
                              }
                              data-testid="btn-confirmar"
                            >
                              Confirmar
                            </Button>
                          )}
                          {actions.includes('cancelar') && (
                            <Button
                              variant="danger-outline"
                              loading={inProgress(appointment.id, 'cancelar')}
                              disabled={busy}
                              onClick={() => void cancel(appointment)}
                              data-testid="btn-cancelar"
                            >
                              Cancelar
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {appointments.status === 'ok' && (
          <Pagination page={appointments.page} onChange={goTo} loading={appointments.refreshing} />
        )}
      </section>
      {dialog}
    </div>
  );
}
