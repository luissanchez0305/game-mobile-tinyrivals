export type Player = 0 | 1;
export type Winner = Player | 'draw';
export const other = (p: Player): Player => (p === 0 ? 1 : 0);
