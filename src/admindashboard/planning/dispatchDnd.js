import { closestCenter, pointerWithin } from '@dnd-kit/core';
/** Both directions resolve to the same review; a drop never saves directly. */
export function resolveDispatchMatch(source, target, resource = 'driver') {
  if (!source || !target) return null;
  const work = source.trip || target.trip, person = source[resource] || target[resource];
  return work && person ? { work, resource: person } : null;
}
export function matchingCollisionDetection(args) {
  const workSource = !!args.active.data.current?.trip;
  const targets = args.droppableContainers.filter(container => {
    const data = container.data.current;
    return workSource ? !!(data?.driver || data?.carrier) : !!data?.trip;
  });
  const scoped = { ...args, droppableContainers: targets };
  return args.pointerCoordinates ? pointerWithin(scoped) : closestCenter(scoped);
}
/** Arrow keys jump between compatible targets instead of moving ten pixels. */
export function matchKeyboardCoordinates(event, { context, currentCoordinates }) {
  if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.code)) return undefined;
  const active = context.active?.data.current, workSource = !!active?.trip;
  const candidates = context.droppableContainers.getEnabled().filter(container => {
    const data = container.data.current;
    const rect = context.droppableRects.get(container.id);
    const clip = container.node?.current?.closest('.tdp-driver-scroll,.tdp-calendar-scroll')?.getBoundingClientRect();
    const top = Math.max(0, clip?.top || 0), bottom = Math.min(window.innerHeight, clip?.bottom ?? window.innerHeight);
    const left = Math.max(0, clip?.left || 0), right = Math.min(window.innerWidth, clip?.right ?? window.innerWidth);
    const visible = rect && rect.top < bottom && rect.top + rect.height > top && rect.left < right && rect.left + rect.width > left;
    return visible && (workSource ? !!(data?.driver || data?.carrier) : !!data?.trip);
  }).sort((a, b) => {
    const left = context.droppableRects.get(a.id), right = context.droppableRects.get(b.id);
    return left.top - right.top || left.left - right.left;
  });
  if (!candidates.length || !context.collisionRect) return undefined;
  event.preventDefault();
  const forward = ['ArrowRight', 'ArrowDown'].includes(event.code), current = candidates.findIndex(candidate => candidate.id === context.over?.id);
  const index = current < 0 ? 0 : (current + (forward ? 1 : -1) + candidates.length) % candidates.length;
  const target = context.droppableRects.get(candidates[index].id), rect = context.collisionRect;
  return { x: currentCoordinates.x + target.left + target.width / 2 - rect.left - rect.width / 2, y: currentCoordinates.y + target.top + target.height / 2 - rect.top - rect.height / 2 };
}
