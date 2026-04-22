import type { StoryScript } from './StoryNode';

export const INTRO_SCRIPT: StoryScript = {
  startId: 'n1',
  nodes: {
    n1: {
      id: 'n1', type: 'narration', next: 'n2', lines: [
        { text: '"..아 ... 습 경..."', style: 'speech' },
        { text: '평화로운 초월의 어느 주말.', style: 'narration' },
        { text: '밖에서 시끄러운 소리가 들린다.', style: 'narration' },
        { text: "'시위라도 하는건가...?'", style: 'thought' },
      ],
    },
    n2: {
      id: 'n2', type: 'choice',
      prompt: { text: "'창을 열어서 확인해봐야겠지?'", style: 'thought' },
      options: [
        { key: 'Y', label: '예',    next: 'yes1' },
        { key: 'N', label: '아니오', next: 'no1'  },
      ],
    },
    yes1: {
      id: 'yes1', type: 'narration', next: 'obj', lines: [
        { text: '"아-! 아-! 공습경보! 경찰력 총동원-!"', style: 'speech' },
        { text: "'데엣-! 뭐야 저 미친놈들은!!'", style: 'thought' },
        { text: '"황금 올리브를 내놓지 않으면 침략하겠다!"', style: 'speech' },
        { text: '저 녀석들 틀림없이 그녀석들이다.', style: 'narration' },
        { text: '울산에서부터 악명높은 황올사랑단.', style: 'narration' },
        { text: '"우리가 나가서 황올 사랑단을 막지 않으면..."', style: 'speech' },
        { text: '"전 세계 가금류 공급망 시스템이 붕괴되고 말거야."', style: 'speech' },
        { text: '"... 출동하자. 공주!"', style: 'speech' },
        { text: '"응! 가자! 출동 시퀀스 ON-!"', style: 'speech' },
      ],
    },
    obj: {
      id: 'obj', type: 'objective', next: 'end_play',
      title: 'OBJECTIVE',
      body: '초월을 지키는 영웅부부가 되어\n황올사랑단의 습격으로부터 초월역을\n안전하게 지켜내세요.',
    },
    end_play:  { id: 'end_play',  type: 'end', target: 'HeroSelectScene' },
    no1: {
      id: 'no1', type: 'narration', next: 'bad_end', lines: [
        { text: "'뭐...별일 있겠어. 잠이나 자야지.'", style: 'thought' },
      ],
    },
    bad_end: {
      id: 'bad_end', type: 'game_over',
      title: 'GAME OVER',
      body: '초월역이 황올사랑단에게 점령당했다.\n전 세계 가금류 공급망이 붕괴되었다.',
      retryLabel: '다시하기',
    },
  },
};
