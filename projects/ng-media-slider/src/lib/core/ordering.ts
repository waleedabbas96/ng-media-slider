import { OrderType } from '../models';

const hasOrder = (item: { order?: number | null }): item is { order: number } =>
  typeof item.order === 'number' && !!item.order;

/**
 * Returns a new array sorted by `order`. Items without a truthy `order`
 * (missing, null or 0) keep their relative position after the ordered ones,
 * and equal orders keep their relative position too.
 * Never modifies `items` or the objects in it (DEV-07).
 * Parity reference: `NgImageSliderService.orderArray()`.
 */
export function orderItems<T extends { order?: number | null }>(items: readonly T[], type: OrderType): T[] {
  const direction = type === 'DESC' ? -1 : 1;
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const aOrdered = hasOrder(a.item);
      const bOrdered = hasOrder(b.item);
      if (aOrdered !== bOrdered) {
        return aOrdered ? -1 : 1;
      }
      if (aOrdered && bOrdered) {
        const diff = ((a.item.order as number) - (b.item.order as number)) * direction;
        if (diff !== 0) return diff;
      }
      return a.index - b.index;
    })
    .map(({ item }) => item);
}

/** True when any item has an `order` key, which is when the originals sorted at all. */
export function hasOrderKey(items: readonly { order?: unknown }[]): boolean {
  return items.some((item) => Object.prototype.hasOwnProperty.call(item, 'order'));
}
