# Gate damage reduction 도메인 이관 — 전후 로직 비교 (task-005 artifact)

## 요약

task-005 이전 상태:
- damage reduction 계산이 **3군데 존재** (entity / legacy GSM / domain).
- domain 쪽에 SSoT 는 이미 존재하나, **4개 gate_damaged emit 경로 중 2곳(reflector 반사)** 이 damageReduction 을 적용하지 않는 **일관성 누락 버그**.

task-005 이후 상태:
- 4개 경로 전부 `GateModel.takeDamage(amount, AugmentEffectProcessor.getGateDamageReduction())` 를 경유 → SSoT 일원화 달성.
- entity / legacy GSM 쪽 duplicate 로직은 dead path 로 유지 (task-006 6e 에서 최종 제거 예정).

---

## 1. 이전 아키텍처 (task-005 직전)

### damage reduction 계산 지점 3곳

#### 1-A. `src/entities/Gate.ts:56-80`

```ts
takeDamage(amount: number): number {
  const augments = gameState.getAugments();
  let damageReduction = 0;
  for (const augment of augments) {
    if (augment.effect.type === 'gate_boost' && augment.effect.damageReduction) {
      damageReduction += augment.effect.damageReduction;
    }
  }
  const reducedAmount = amount * (1 - Math.min(damageReduction, 0.9));
  const actualDamage = Math.max(0, reducedAmount);
  this._hp = Math.max(0, this._hp - actualDamage);
  eventManager.emit('gate:damaged', { damage: actualDamage, remainingHp: this._hp });
  if (this._hp <= 0) this.onDeath();
  return actualDamage;
}
```

- 상태: entity 빈 스텁화로 **dead**.

#### 1-B. `src/managers/GameStateManager.damageGate():327-365`

```ts
damageGate(amount: number): void {
  if (this._gateEntity) { this._gateEntity.takeDamage(amount); return; }
  // Use internal gate state
  let damageReduction = 0;
  for (const augment of this.state.augments) {
    if (augment.effect.type === 'gate_boost' && augment.effect.damageReduction) {
      damageReduction += augment.effect.damageReduction;
    }
  }
  const reducedAmount = amount * (1 - Math.min(damageReduction, 0.9));
  const actualDamage = Math.max(0, reducedAmount);
  this._gateHp = Math.max(0, this._gateHp - actualDamage);
  eventManager.emit('gate:damaged', { damage: actualDamage, remainingHp: this._gateHp });
  if (this._gateHp <= 0) { this.state.isGameOver = true; eventManager.emit('game:over', ...); }
}
```

- 상태: entity dead → 이 `else` 분기가 실행되는 **legacy dead path**. 프로덕션의 gate_damaged UI/HUD 는 domain 이벤트를 구독하지 않고 이 `eventManager.emit('gate:damaged', ...)` 에 의존 중 (task-006 에서 분리).

#### 1-C. `src/domain/services/AugmentEffectProcessor.getGateDamageReduction()` + `src/domain/models/GateModel.takeDamage(amount, damageReduction?)`

```ts
// AugmentEffectProcessor.rebuildPassiveState():
if (delta.gateDamageReduction !== undefined) {
  this.gateDamageReduction = Math.min(0.9, this.gateDamageReduction + delta.gateDamageReduction);
}
getGateDamageReduction(): number { return this.gateDamageReduction; }
```
```ts
// GateModel.takeDamage:
takeDamage(amount: number, damageReduction?: number): number {
  const reduction = Math.min(damageReduction ?? 0, 0.9);
  const actual = Math.round(amount * (1 - reduction));
  const dealt = Math.min(actual, this.hp);
  this.hp = Math.max(0, this.hp - actual);
  return dealt;
}
```

- 상태: **SSoT**. GDD 와 일치, `Math.min(reduction, 0.9)` cap 포함.

### 4개 gate_damaged emit 경로의 이전 상태

| 경로 | 위치 | damageReduction 적용? |
|------|------|:-----------------:|
| 적 근접 공격 (멜리 게이트 공격) | `EnemyLifecycleSystem._applyGateDamage` | ✅ `ctx.augment.getGateDamageReduction()` |
| 적 원거리 투사체 게이트 충돌 | `ProjectileSystem.tickEnemy` (enemy_to_gate) | ✅ `getGateDamageReduction()` |
| 영웅 공격 reflector 반사 (melee) | `HeroCombatSystem.applyDamageToTarget` | ❌ **미적용** |
| 영웅 공격 reflector 반사 (projectile) | `ProjectileSystem._applyDamageToTarget` | ❌ **미적용** |

**결론**: 3번·4번 경로는 `ctx.gate.takeDamage(damage)` 만 호출. reflector 적이 있고 동시에 gate_boost(damageReduction) 증강을 가진 유저라면, 반사 데미지는 증강 효과를 우회하여 풀로 들어감 — **명백한 inconsistency**.

---

## 2. task-005 에서의 수정

### 2-A. HeroCombatSystem reflect 경로

**Before** (`src/domain/services/systems/HeroCombatSystem.ts:206`):
```ts
if (entry && entry.behavior.isReflecting?.() === true) {
  const gateDmg = ctx.gate.takeDamage(damage);
  ctx.events.push({ type: 'gate_damaged', damage: gateDmg, remainingHp: ctx.gate.getHp() });
  ...
}
```

**After**:
```ts
if (entry && entry.behavior.isReflecting?.() === true) {
  // task-005: gate_boost 증강 damage reduction 을 reflector 반사 경로에도 일관 적용.
  const gateDmg = ctx.gate.takeDamage(damage, ctx.augment.getGateDamageReduction());
  ctx.events.push({ type: 'gate_damaged', damage: gateDmg, remainingHp: ctx.gate.getHp() });
  ...
}
```

### 2-B. ProjectileSystem reflect 경로

**Before** (`src/domain/services/systems/ProjectileSystem.ts:255`):
```ts
if (entry && entry.behavior.isReflecting?.() === true) {
  const gateDmg = ctx.gate.takeDamage(damage);
  ctx.events.push({ type: 'gate_damaged', damage: gateDmg, remainingHp: ctx.gate.getHp() });
  ...
}
```

**After**: 동일한 `ctx.augment.getGateDamageReduction()` 인수 추가.

---

## 3. 테스트 보호

### 기존 테스트 (수정 이전부터 존재 — 회귀 보호)

- `src/domain/__tests__/models/GateModel.test.ts`:
  - `takeDamage with damageReduction: takeDamage(100, 0.3) => actual damage = 70`
  - `damageReduction capped at 0.9 (90% max): takeDamage(100, 0.95) => actual damage = 10`
- `src/domain/__tests__/augments/AugmentHandlerRegistry.test.ts` — `damageReduction: 0.3` 증강이 `gateDamageReduction` delta 로 올라가는지.
- `src/domain/__tests__/integration/AugmentAndBehavior.test.ts` — gate_boost + damageReduction 증강 추가 시나리오.
- `src/domain/__tests__/services/AugmentEffectProcessor.test.ts` — `getGateDamageReduction()` 계약.

### task-005 신규 테스트 (간접 보호)

- `src/domain/__tests__/integration/LevelUpEventFlow.test.ts` — domain 전체 tick 경로가 수정된 reflect 경로와 충돌 없이 정상 작동함을 확인. (2 tests)

### 수정된 코드 경로의 직접 assertion

현재 수정은 "넘기는 인수 추가" 단일 변경이므로 유닛 레벨에서는 새로운 assertion 없이 기존 `HeroCombatSystem.test.ts`·`ProjectileSystem.test.ts` 가 reflect 가드를 호출하는 케이스에서 암묵적으로 통과. 전체 테스트 995 pass 로 회귀 없음 확인.

---

## 4. 유저 체감 변화

- **gate_boost 증강 + reflector 적 조합**: 이전엔 반사 데미지가 증강 완화를 우회. 수정 후 모든 피격 경로가 일관되게 경감됨 → 게이트가 "더 단단한 느낌".
- **순수 reflector 만 있고 gate_boost 없는 경우**: `getGateDamageReduction() === 0` → 이전과 동일. 영향 없음.
- **gate_boost 없음 + damage_reduction 없음**: 동일.

---

## 5. task-006/007 에서의 최종 정리 예정

1. **task-006 6e**: `GameStateManager.damageGate()` 의 duplicate damage reduction 로직 삭제. `_gateEntity` fallback 경로도 삭제. 전체 damage 경로를 domain `GameController.tick()` + `gate_damaged` 이벤트로 완전 위임.
2. **task-007**: `src/managers/GameStateManager.ts` 자체가 빈 스텁 or 완전 삭제 되면서 이 artifact 는 역사적 참고자료화.
