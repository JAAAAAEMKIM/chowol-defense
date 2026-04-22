import type { IDamageModifier, DamageContext } from './IDamageModifier';

export class BurnModifier implements IDamageModifier {
  constructor(private dps: number, private duration: number) {}

  apply(context: DamageContext): void {
    context.primaryTarget.model.applyBurn(this.dps, this.duration);
  }
}
