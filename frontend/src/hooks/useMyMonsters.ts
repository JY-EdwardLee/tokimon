import React from 'react';
import { getMyMonsters, MyMonster } from '../services/monsters';

export function useMyMonsters(paramUserMonsterId?: number) {
  const [myMonsters, setMyMonsters] = React.useState<MyMonster[]>([]);
  const [selectedUserMonsterId, setSelectedUserMonsterId] = React.useState<number | undefined>(undefined);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const resp = await getMyMonsters();
      const list = resp?.data ?? [];
      setMyMonsters(list);
      // 기본 선택: 파라미터 우선 → 대표 몬스터 → 첫 번째
      if (paramUserMonsterId) {
        setSelectedUserMonsterId(paramUserMonsterId);
      } else {
        const rep = list.find((m: MyMonster) => m.isRepcharacter);
        if (rep) setSelectedUserMonsterId(rep.userMonsterId);
        else if (list[0]) setSelectedUserMonsterId(list[0].userMonsterId);
      }
    } finally {
      setLoading(false);
    }
  }, [paramUserMonsterId]);

  return {
    myMonsters,
    selectedUserMonsterId,
    setSelectedUserMonsterId,
    loading,
    load,
  } as const;
}
