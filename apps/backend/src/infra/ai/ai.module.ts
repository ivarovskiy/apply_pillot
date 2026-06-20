import { Global, Module } from '@nestjs/common';
import { NotImplementedAiGateway } from './not-implemented.gateway';

/** Injection token for the AiGateway port. */
export const AI_GATEWAY = Symbol('AI_GATEWAY');

@Global()
@Module({
  providers: [{ provide: AI_GATEWAY, useClass: NotImplementedAiGateway }],
  exports: [AI_GATEWAY],
})
export class AiModule {}
