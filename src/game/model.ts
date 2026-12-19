export type Species = '鸡' | '猪' | '龟' | '蜂' | '狼' | '兔' | '刺猬' | '猫' | '狐狸' | '水牛'

export const species: Species[] = ['鸡', '猪', '龟', '蜂', '狼', '兔', '刺猬', '猫', '狐狸', '水牛']

export type Member = {
  id: number
  kind: Species
  level: number
  innate: number
  traits: Partial<Record<Species, number>>
  form?: '飞天铁甲鸡' | '万鸡之王' | '双生甲猪'
}

export type Stage = 3 | 6 | 10
