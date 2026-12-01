import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PLAZO_DE_AUTENTICACION, PLAZO_DE_AUTENTICACION_MS } from './realtime.constants';
import { RealtimeService } from './realtime.service';

// Avisos en tiempo real por WebSocket. Exporta el service para que los casos de uso publiquen.
@Module({
  imports: [AuthModule],
  providers: [
    RealtimeService,
    { provide: PLAZO_DE_AUTENTICACION, useValue: PLAZO_DE_AUTENTICACION_MS },
  ],
  exports: [RealtimeService],
})
export class RealtimeModule {}
