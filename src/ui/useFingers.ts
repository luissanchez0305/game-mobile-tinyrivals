import { useRef, type ComponentRef, type RefObject } from 'react';
import { Platform, type GestureResponderEvent, type PointerEvent, type View } from 'react-native';
import type { Player } from '../logic/types';

/**
 * Follows one finger per player on a shared table. A finger belongs to the half it lands in,
 * and keeps belonging to that player even if it crosses the middle.
 */
export function useFingers(ref: RefObject<ComponentRef<typeof View> | null>, height: number, onMove: (player: Player, x: number, y: number) => void) {
  const origin = useRef({ x: 0, y: 0 });
  const owner = useRef(new Map<string | number, Player>());

  const onLayout = () => {
    ref.current?.measure((_x, _y, _w, _h, pageX, pageY) => {
      origin.current = { x: pageX, y: pageY };
    });
  };
  const down = (id: string | number, px: number, py: number) => {
    const y = py - origin.current.y;
    const p: Player = y > height / 2 ? 0 : 1;
    if ([...owner.current.values()].includes(p)) return;
    owner.current.set(id, p);
    onMove(p, px - origin.current.x, y);
  };
  const move = (id: string | number, px: number, py: number) => {
    const p = owner.current.get(id);
    if (p !== undefined) onMove(p, px - origin.current.x, py - origin.current.y);
  };
  const up = (id: string | number) => owner.current.delete(id);

  const each = (e: GestureResponderEvent, f: (id: string | number, x: number, y: number) => void) =>
    e.nativeEvent.changedTouches.forEach((t) => f(t.identifier, t.pageX, t.pageY));

  return Platform.OS === 'web'
    ? {
          onLayout,
          onPointerDown: (e: PointerEvent) => down(e.nativeEvent.pointerId, e.nativeEvent.pageX, e.nativeEvent.pageY),
          onPointerMove: (e: PointerEvent) => move(e.nativeEvent.pointerId, e.nativeEvent.pageX, e.nativeEvent.pageY),
          onPointerUp: (e: PointerEvent) => up(e.nativeEvent.pointerId),
          onPointerCancel: (e: PointerEvent) => up(e.nativeEvent.pointerId),
          onPointerLeave: (e: PointerEvent) => up(e.nativeEvent.pointerId),
        }
    : {
          onLayout,
          onTouchStart: (e: GestureResponderEvent) => each(e, down),
          onTouchMove: (e: GestureResponderEvent) => each(e, move),
          onTouchEnd: (e: GestureResponderEvent) => each(e, up),
          onTouchCancel: (e: GestureResponderEvent) => each(e, up),
        };
}
