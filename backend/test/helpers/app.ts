import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { setupApp } from '../../src/app.setup';
import { Clock } from '../../src/common/time/clock';
import { AUTH_TIMEOUT } from '../../src/modules/realtime/realtime.constants';

// Levanta la app real (mismos pipes, filtros y guards que producción) para tests de integración.
// Con `ahora` fija la hora actual, para que las reglas que dependen de ella sean deterministas.
// `authTimeoutMs` acorta lo que espera el WebSocket al mensaje de autenticación.
export async function createTestApp(
  options: { now?: Date; authTimeoutMs?: number } = {},
): Promise<INestApplication> {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  const { now, authTimeoutMs } = options;
  if (now) {
    builder.overrideProvider(Clock).useValue({ now: () => now });
  }
  if (authTimeoutMs !== undefined) {
    builder.overrideProvider(AUTH_TIMEOUT).useValue(authTimeoutMs);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
  await app.init();
  return app;
}
