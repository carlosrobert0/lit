/**
 * @license
 * Copyright The Lit Project Contributors.
 * SPDX-License-Identifier: BSD-3-Clause
 */

import {expect, fixture, html, nextFrame} from '@open-wc/testing';
import {ignoreBenignErrors} from '../helpers.js';
import {LitVirtualizer} from '../../lit-virtualizer.js';
import '../../lit-virtualizer.js';
import {virtualizerRef, VirtualizerHostElement} from '../../virtualize.js';

const items = Array.from({length: 1000}, (_, i) => i);
const renderItem = (i: number) =>
  html`<div style="height: 50px; width: 100%">${i}</div>`;

async function frames(count = 10) {
  for (let i = 0; i < count; i++) {
    await nextFrame();
  }
}

// Two virtualizers side by side, both using the window as their scroller
async function twoVirtualizers() {
  const container = await fixture(html`
    <div style="display: grid; grid-template-columns: 1fr 1fr">
      <lit-virtualizer
        .items=${items}
        .renderItem=${renderItem}
      ></lit-virtualizer>
      <lit-virtualizer
        .items=${items}
        .renderItem=${renderItem}
      ></lit-virtualizer>
    </div>
  `);
  const [a, b] = Array.from(
    container.querySelectorAll<LitVirtualizer>('lit-virtualizer')
  );
  await frames();
  return [a, b] as const;
}

// Make a virtualizer correct a scroll error, as it does when its size
// estimates change
function correctScrollError(virtualizer: LitVirtualizer, top: number) {
  const controller = (virtualizer as VirtualizerHostElement)[
    virtualizerRef
  ] as unknown as {
    _scrollError: {top: number; left: number};
    _correctScrollError(): void;
  };
  controller._scrollError = {top, left: 0};
  controller._correctScrollError();
}

describe('virtualizers sharing a scroller', () => {
  ignoreBenignErrors(beforeEach, afterEach);

  afterEach(() => window.scrollTo(0, 0));

  for (const order of [
    [0, 1],
    [1, 0],
  ]) {
    it(`restores the window's scroll methods (disconnect order ${order})`, async () => {
      const {scroll, scrollTo, scrollBy} = window;
      const virtualizers = await twoVirtualizers();
      expect(window.scrollTo).not.to.equal(scrollTo);

      virtualizers[order[0]].remove();
      expect(window.scrollTo).not.to.equal(scrollTo);
      virtualizers[order[1]].remove();

      expect(window.scroll).to.equal(scroll);
      expect(window.scrollTo).to.equal(scrollTo);
      expect(window.scrollBy).to.equal(scrollBy);
    });
  }

  it('keeps a pin when another virtualizer corrects its scroll error', async () => {
    const [a, b] = await twoVirtualizers();
    let unpinned = false;
    a.addEventListener('unpinned', () => (unpinned = true));
    a.element(100)!.scrollIntoView({block: 'start'});
    await frames();
    const pinnedPosition = window.scrollY;

    correctScrollError(b, -50);
    await frames();

    expect(unpinned).to.equal(false);
    expect(window.scrollY).to.equal(pinnedPosition);
  });

  it('lets the newest of two pins win', async () => {
    const [a, b] = await twoVirtualizers();
    const unpinned: string[] = [];
    a.addEventListener('unpinned', () => unpinned.push('a'));
    b.addEventListener('unpinned', () => unpinned.push('b'));
    a.element(100)!.scrollIntoView({block: 'start'});
    await frames();

    b.element(300)!.scrollIntoView({block: 'start'});
    await frames();

    expect(unpinned).to.deep.equal(['a']);
    expect(window.scrollY).to.be.greaterThan(10000);
  });

  it('drops the smooth scroll of a virtualizer that disconnects', async () => {
    const [a, b] = await twoVirtualizers();
    a.element(500)!.scrollIntoView({block: 'start', behavior: 'smooth'});
    a.remove();
    // An instant native scroll cancels the smooth one still in flight
    document.documentElement.scrollTop = 0;
    await frames();

    correctScrollError(b, -50);
    await frames(30);

    expect(window.scrollY).to.equal(50);
  });
});
