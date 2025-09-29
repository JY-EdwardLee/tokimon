// Shared debate topics list and helpers
export type DebateTopic = {
  idx: number;
  title: string;
  positionA: string;
  positionB: string;
};

export const DEBATE_TOPICS: DebateTopic[] = [
  { idx: 1, title: '4족 보행 동물 바지 논쟁', positionA: '다리 네개에 모두 입힌다', positionB: '하반신에만 입힌다' },
  { idx: 2, title: '복숭아 선호도', positionA: '딱복 (딱딱한 복숭아)', positionB: '물복 (물컹한 복숭아)' },
  { idx: 3, title: '실수의 무게', positionA: '도와주려다 그릇 10개 깬 애', positionB: '장난치다가 그릇 1개 깬 애' },
  { idx: 4, title: '깻잎 논쟁', positionA: '다른 이성이 깻잎 떼줘도 된다', positionB: '다른 이성이 깻잎 떼주면 안된다' },
  { idx: 5, title: '새우 논쟁', positionA: '다른 이성이 새우껍질 까줘도 된다', positionB: '다른 이성이 새우껍질 까주면 안된다' },
  { idx: 6, title: '라면 조리법', positionA: '스프 먼저 넣는다', positionB: '면 먼저 넣는다' },
  { idx: 7, title: '극한의 선택 1', positionA: '똥맛 카레', positionB: '카레맛 똥' },
  { idx: 8, title: '극한의 선택 2', positionA: '토맛 토마토', positionB: '토마토맛 토' },
  { idx: 9, title: '탕수육 섭취법', positionA: '부먹 (부어먹기)', positionB: '찍먹 (찍어먹기)' },
  { idx: 10, title: '소문의 딜레마', positionA: '똥 먹었는데 소문 안나기', positionB: '똥 안먹었는데 먹었다고 소문나기' },
  { idx: 11, title: '긴급상황 우선순위', positionA: '목욕탕 화재시 얼굴 가리기', positionB: '목욕탕 화재시 중요부위 가리기' },
];

export function getTopicByIdx(idx?: number | null): DebateTopic | undefined {
  if (idx == null || Number.isNaN(Number(idx))) return undefined;
  const n = Number(idx);
  return DEBATE_TOPICS.find(t => t.idx === n);
}
