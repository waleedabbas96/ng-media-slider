import { LayoutCase, NavigationCase, v10, v16 } from '../../parity-fixtures/fixtures';
import { normalizeImageSize, normalizeSlideImage } from './normalize-inputs';
import {
  arrowClickPayload,
  arrowState,
  finiteNext,
  finitePositionForIndex,
  finitePrev,
  infiniteAnimationTarget,
  infiniteOrder,
  infiniteRestPosition,
  infiniteStep,
  measureTrack,
  TrackMetrics,
  visibleIndex,
} from './track-engine';

/** Viewport height the recorder used in the browser. */
const VIEWPORT_HEIGHT = 800;

function metricsFor(
  inputs: Record<string, unknown> | undefined,
  images: number,
  containerWidth: number,
  platform = 'browser',
): { metrics: TrackMetrics; infinite: boolean; slideBy: number } {
  const infinite = inputs?.['infinite'] === true;
  const slideBy = normalizeSlideImage(inputs?.['slideImage']);
  const rendered = images + (infinite ? slideBy : 0);
  const metrics = measureTrack(
    normalizeImageSize(inputs?.['imageSize']),
    rendered,
    containerWidth,
    platform === 'server' ? null : VIEWPORT_HEIGHT,
  );
  return { metrics, infinite, slideBy };
}

describe('measureTrack + initial arrows (parity with setSliderWidth)', () => {
  for (const c of v10.layout) {
    const { name, images, containerWidth, platform, inputs } = c.scenario;
    it(name, () => {
      const { metrics, infinite, slideBy } = metricsFor(inputs, images, containerWidth, platform);
      const o: LayoutCase['output'] = c.output;

      // DEV-13: on the server the originals used a 200px default height and switched to
      // 205px in the browser, causing a layout shift on hydration. Use 205px on both.
      const tileHeight = platform === 'server' ? 205 : o.tileHeight;

      expect(metrics).toEqual({
        containerWidth: o.containerWidth,
        tileWidth: o.tileWidth,
        tileHeight,
        space: o.space,
        step: o.step,
        trackWidth: o.trackWidth,
      });
      const start = infinite ? infiniteRestPosition(metrics, slideBy) : 0;
      expect(start).toBe(o.leftPos);
      expect(arrowState(start, metrics, infinite)).toEqual({ prevDisable: o.prevDisable, nextDisable: o.nextDisable });
    });
  }
});

/** Replays a recorded scenario through the core functions, the way the component will. */
function replay(c: NavigationCase) {
  const { images, containerWidth, inputs } = c.scenario;
  const { metrics, infinite, slideBy } = metricsFor(inputs, images, containerWidth);

  if (infinite) {
    let first = 0;
    const steps = c.steps.slice(1).map((s) => {
      const direction = s.action as 'next' | 'prev';
      const animatingTo = infiniteAnimationTarget(metrics, slideBy, direction);
      first = infiniteStep(images, slideBy, first, direction);
      return {
        animatingTo,
        rest: infiniteRestPosition(metrics, slideBy),
        order: infiniteOrder(images, slideBy, first),
        visible: first,
        arrowClick: [arrowClickPayload(direction, arrowState(0, metrics, true), true)],
      };
    });
    return { kind: 'infinite' as const, initialOrder: infiniteOrder(images, slideBy, 0), steps };
  }

  let position = 0;
  const steps = c.steps.slice(1).map((s) => {
    const direction = s.action as 'next' | 'prev';
    const before = arrowState(position, metrics, false);
    const blocked = direction === 'next' ? before.nextDisable : before.prevDisable;
    if (!blocked) {
      position = direction === 'next' ? finiteNext(position, metrics, slideBy) : finitePrev(position, metrics, slideBy);
    }
    const arrows = arrowState(position, metrics, false);
    return {
      position,
      arrows,
      visible: visibleIndex(position, metrics),
      arrowClick: blocked ? [] : [arrowClickPayload(direction, arrows, false)],
    };
  });
  return { kind: 'finite' as const, metrics, steps };
}

describe('navigation (parity with next()/prev())', () => {
  for (const c of v10.navigation) {
    it(c.scenario.name, () => {
      const result = replay(c);
      const recordedSteps = c.steps.slice(1);

      if (result.kind === 'infinite') {
        expect(result.initialOrder).toEqual(c.steps[0].settled.order);
        result.steps.forEach((s, i) => {
          const r = recordedSteps[i];
          expect({ animatingTo: s.animatingTo, rest: s.rest, order: s.order, visible: s.visible, arrowClick: s.arrowClick }).toEqual({
            animatingTo: r.animating!.leftPos,
            rest: r.settled.leftPos,
            order: r.settled.order,
            visible: r.settled.visibleIndex,
            arrowClick: r.arrowClick,
          });
        });
        return;
      }

      result.steps.forEach((s, i) => {
        const r = recordedSteps[i];
        // DEV-10: the visible index (pagination "N of M") counts tile margins. The originals divided
        // by the tile width alone, so with large `space` the counter skipped (e.g. 2 → 4).
        const expectedVisible = Math.round(Math.abs(r.settled.leftPos) / result.metrics.step);
        expect({ position: s.position, arrows: s.arrows, visible: s.visible, arrowClick: s.arrowClick }).toEqual({
          position: r.settled.leftPos,
          arrows: { prevDisable: r.settled.prevDisable, nextDisable: r.settled.nextDisable },
          visible: expectedVisible,
          arrowClick: (r.arrowClick ?? []).map((a) => ({ ...a })),
        });
      });
    });
  }

  it('DEV-10 only changes the big-space scenario', () => {
    const changed = v10.navigation.filter((c) => {
      if (c.scenario.inputs?.['infinite']) return false;
      const { metrics } = metricsFor(c.scenario.inputs, c.scenario.images, c.scenario.containerWidth);
      return c.steps.some((s) => Math.round(Math.abs(s.settled.leftPos) / metrics.step) !== s.settled.visibleIndex);
    });
    expect(changed.map((c) => c.scenario.name)).toEqual(['finite-big-space']);
  });
});

describe('position after resize (plan D5)', () => {
  for (const r of v10.resize) {
    it(`after ${r.nextsBeforeResize} × next`, () => {
      const { metrics } = metricsFor({ imageSize: { width: 200, space: 10 } }, 10, 1000);
      expect(finitePositionForIndex(r.before.visibleIndex, metrics)).toBe(r.after.leftPos);
    });
  }

  it('confirms ng-image-slider-v16 is off by 2 × space (DEV-09 is a real change)', () => {
    v16.resize.forEach((r, i) => expect(r.after.leftPos).toBe(v10.resize[i].after.leftPos - 2 * 10));
    expect(v16.layout.find((l) => l.scenario.name === 'defaults')!.output.leftPos).toBe(-6);
  });
});
