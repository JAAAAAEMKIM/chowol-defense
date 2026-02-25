// Asset Integration Tests
// 에셋 파일 존재 여부 및 로딩 경로 검증

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const ASSETS_BASE = path.resolve(__dirname, '../../../public/assets');

describe('Asset Integration Tests', () => {
  // ============================================
  // 1. 유닛 스프라이트 테스트
  // ============================================
  describe('1. Unit Sprites', () => {
    const unitsPath = path.join(ASSETS_BASE, 'units');

    describe('Hero Sprites', () => {
      it('should have Blue Warrior idle sprite', () => {
        const filePath = path.join(unitsPath, 'Blue Units/Warrior/Warrior_Idle.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have Blue Warrior attack sprite', () => {
        const filePath = path.join(unitsPath, 'Blue Units/Warrior/Warrior_Attack1.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Enemy Sprites - Basic (Red Pawn)', () => {
      it('should have Red Pawn run sprite', () => {
        const filePath = path.join(unitsPath, 'Red Units/Pawn/Pawn_Run.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have Red Pawn idle sprite', () => {
        const filePath = path.join(unitsPath, 'Red Units/Pawn/Pawn_Idle.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Enemy Sprites - Rush (Red Archer)', () => {
      it('should have Red Archer run sprite', () => {
        const filePath = path.join(unitsPath, 'Red Units/Archer/Archer_Run.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have Red Archer idle sprite', () => {
        const filePath = path.join(unitsPath, 'Red Units/Archer/Archer_Idle.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Enemy Sprites - Tank (Red Lancer)', () => {
      it('should have Red Lancer run sprite', () => {
        const filePath = path.join(unitsPath, 'Red Units/Lancer/Lancer_Run.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have Red Lancer idle sprite', () => {
        const filePath = path.join(unitsPath, 'Red Units/Lancer/Lancer_Idle.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Enemy Sprites - Split (Purple Pawn)', () => {
      it('should have Purple Pawn run sprite', () => {
        const filePath = path.join(unitsPath, 'Purple Units/Pawn/Pawn_Run.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have Purple Pawn idle sprite', () => {
        const filePath = path.join(unitsPath, 'Purple Units/Pawn/Pawn_Idle.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Gate Defender', () => {
      it('should have Blue Lancer for gate defender', () => {
        const filePath = path.join(unitsPath, 'Blue Units/Lancer/Lancer_Idle.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });
  });

  // ============================================
  // 2. 건물 스프라이트 테스트
  // ============================================
  describe('2. Building Sprites', () => {
    const buildingsPath = path.join(ASSETS_BASE, 'buildings');

    it('should have Tower sprite', () => {
      const filePath = path.join(buildingsPath, 'Blue Buildings/Tower.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have House1 sprite', () => {
      const filePath = path.join(buildingsPath, 'Blue Buildings/House1.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have House2 sprite', () => {
      const filePath = path.join(buildingsPath, 'Blue Buildings/House2.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have House3 sprite', () => {
      const filePath = path.join(buildingsPath, 'Blue Buildings/House3.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  // ============================================
  // 3. 투사체 스프라이트 테스트
  // ============================================
  describe('3. Projectile Sprites', () => {
    const projectilesPath = path.join(ASSETS_BASE, 'projectiles');

    it('should have blue arrow sprite', () => {
      const filePath = path.join(projectilesPath, 'arrow_blue.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have red arrow sprite', () => {
      const filePath = path.join(projectilesPath, 'arrow_red.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have purple arrow sprite', () => {
      const filePath = path.join(projectilesPath, 'arrow_purple.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  // ============================================
  // 4. UI 스프라이트 테스트
  // ============================================
  describe('4. UI Sprites', () => {
    const uiPath = path.join(ASSETS_BASE, 'ui');

    describe('Buttons', () => {
      it('should have BigBlueButton_Regular', () => {
        const filePath = path.join(uiPath, 'Buttons/BigBlueButton_Regular.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have BigBlueButton_Pressed', () => {
        const filePath = path.join(uiPath, 'Buttons/BigBlueButton_Pressed.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have BigRedButton_Regular', () => {
        const filePath = path.join(uiPath, 'Buttons/BigRedButton_Regular.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Bars', () => {
      it('should have BigBar_Base', () => {
        const filePath = path.join(uiPath, 'Bars/BigBar_Base.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have BigBar_Fill', () => {
        const filePath = path.join(uiPath, 'Bars/BigBar_Fill.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Icons (for skills)', () => {
      const iconIds = ['01', '02', '03', '04', '05', '06'];

      iconIds.forEach((id) => {
        it(`should have Icon_${id}`, () => {
          const filePath = path.join(uiPath, `Icons/Icon_${id}.png`);
          expect(fs.existsSync(filePath)).toBe(true);
        });
      });
    });

    describe('Papers', () => {
      it('should have RegularPaper', () => {
        const filePath = path.join(uiPath, 'Papers/RegularPaper.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });

      it('should have SpecialPaper', () => {
        const filePath = path.join(uiPath, 'Papers/SpecialPaper.png');
        expect(fs.existsSync(filePath)).toBe(true);
      });
    });

    describe('Ribbons', () => {
      const colors = ['Blue', 'Red', 'Purple', 'Yellow'];

      colors.forEach((color) => {
        it(`should have Ribbon_${color}`, () => {
          const filePath = path.join(uiPath, `Ribbons/Ribbon_${color}.png`);
          expect(fs.existsSync(filePath)).toBe(true);
        });
      });
    });
  });

  // ============================================
  // 5. 이펙트 스프라이트 테스트
  // ============================================
  describe('5. Effect Sprites', () => {
    const effectsPath = path.join(ASSETS_BASE, 'effects/gigapack');

    describe('Explosion Effects', () => {
      it('should have stylized_explosion_001 frames', () => {
        const basePath = path.join(effectsPath, 'Explosions/stylized_explosion_001/stylized_explosion_001_large_yellow');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });

      it('should have epic_explosion_001 frames', () => {
        const basePath = path.join(effectsPath, 'Explosions/epic_explosion_001/epic_explosion_001_large_orange');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });
    });

    describe('Impact Effects', () => {
      it('should have symmetrical_impact_001 frames', () => {
        const basePath = path.join(effectsPath, 'Impacts/symmetrical_impact_001/symmetrical_impact_001_large_yellow');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });

      it('should have directional_impact_001 frames', () => {
        const basePath = path.join(effectsPath, 'Impacts/directional_impact_001/directional_impact_001_large_blue');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });
    });

    describe('Lightning Effects', () => {
      it('should have lightning_strike_001 frames', () => {
        const basePath = path.join(effectsPath, 'Lightning/lightning_strike_001/lightning_strike_001_small_violet');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });

      it('should have lightning_burst_001 frames', () => {
        const basePath = path.join(effectsPath, 'Lightning/lightning_burst_001/lightning_burst_001_small_violet');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });
    });

    describe('Magic Effects', () => {
      it('should have round_sparkle_burst_001 frames', () => {
        const basePath = path.join(effectsPath, 'Magic Bursts/round_sparkle_burst_001/round_sparkle_burst_001_small_blue');
        expect(fs.existsSync(path.join(basePath, 'frame0000.png'))).toBe(true);
      });
    });
  });

  // ============================================
  // 6. 파티클 FX 테스트
  // ============================================
  describe('6. Particle FX', () => {
    const particlePath = path.join(ASSETS_BASE, 'effects/Particle FX');

    it('should have Dust_01', () => {
      const filePath = path.join(particlePath, 'Dust_01.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have Fire effects', () => {
      expect(fs.existsSync(path.join(particlePath, 'Fire_01.png'))).toBe(true);
      expect(fs.existsSync(path.join(particlePath, 'Fire_02.png'))).toBe(true);
      expect(fs.existsSync(path.join(particlePath, 'Fire_03.png'))).toBe(true);
    });

    it('should have Explosion effects', () => {
      expect(fs.existsSync(path.join(particlePath, 'Explosion_01.png'))).toBe(true);
      expect(fs.existsSync(path.join(particlePath, 'Explosion_02.png'))).toBe(true);
    });
  });

  // ============================================
  // 7. 타일/배경 테스트
  // ============================================
  describe('7. Tiles and Terrain', () => {
    const tilesPath = path.join(ASSETS_BASE, 'tiles/Terrain');

    it('should have Tilemap_color1', () => {
      const filePath = path.join(tilesPath, 'Tileset/Tilemap_color1.png');
      expect(fs.existsSync(filePath)).toBe(true);
    });

    it('should have Cloud sprites', () => {
      expect(fs.existsSync(path.join(tilesPath, 'Decorations/Clouds/Clouds_01.png'))).toBe(true);
      expect(fs.existsSync(path.join(tilesPath, 'Decorations/Clouds/Clouds_02.png'))).toBe(true);
      expect(fs.existsSync(path.join(tilesPath, 'Decorations/Clouds/Clouds_03.png'))).toBe(true);
    });

    it('should have Rock sprites', () => {
      expect(fs.existsSync(path.join(tilesPath, 'Decorations/Rocks/Rock1.png'))).toBe(true);
      expect(fs.existsSync(path.join(tilesPath, 'Decorations/Rocks/Rock2.png'))).toBe(true);
    });

    it('should have Bush sprites', () => {
      expect(fs.existsSync(path.join(tilesPath, 'Decorations/Bushes/Bushe1.png'))).toBe(true);
    });
  });

  // ============================================
  // 8. 오디오 테스트
  // ============================================
  describe('8. Audio Assets', () => {
    const audioPath = path.join(ASSETS_BASE, 'audio');

    it('should have BGM audio file', () => {
      const filePath = path.join(audioPath, 'bgm.mp3');
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  // ============================================
  // 9. 에셋 경로 일관성 테스트
  // ============================================
  describe('9. Asset Path Consistency', () => {
    it('should have all required directories', () => {
      expect(fs.existsSync(path.join(ASSETS_BASE, 'units'))).toBe(true);
      expect(fs.existsSync(path.join(ASSETS_BASE, 'buildings'))).toBe(true);
      expect(fs.existsSync(path.join(ASSETS_BASE, 'projectiles'))).toBe(true);
      expect(fs.existsSync(path.join(ASSETS_BASE, 'ui'))).toBe(true);
      expect(fs.existsSync(path.join(ASSETS_BASE, 'effects'))).toBe(true);
      expect(fs.existsSync(path.join(ASSETS_BASE, 'tiles'))).toBe(true);
      expect(fs.existsSync(path.join(ASSETS_BASE, 'audio'))).toBe(true);
    });
  });
});
