import { describe, expect, it } from 'vitest';
import { focusHandoff, focusKeeper, handFocus } from './cabin-focus';

class FakePage {
  active: FakeElement | null = null;
  readonly body = new FakeElement(this, null);
  element(parent: FakeElement = this.body) {
    return new FakeElement(this, parent);
  }
  fixUpFocus() {
    if (this.active?.closest('[inert]') || !this.active?.isConnected) this.active = this.body;
  }
}

class FakeElement {
  inert = false;
  connected = true;
  constructor(
    private readonly page: FakePage,
    readonly parent: FakeElement | null,
  ) {}
  get isConnected(): boolean {
    return this.connected && (this.parent?.isConnected ?? true);
  }
  closest(selectors: string): FakeElement | null {
    if (selectors !== '[inert]') throw new Error(`unexpected selector ${selectors}`);
    if (this.inert) return this;
    return this.parent?.closest(selectors) ?? null;
  }
  contains(other: unknown): boolean {
    for (let node = other as FakeElement | null; node; node = node.parent) if (node === this) return true;
    return false;
  }
  focus() {
    this.page.active = this;
  }
}

describe('focusKeeper', () => {
  it('gives focus back to an element that lost it under inert once it is reachable again', () => {
    const page = new FakePage();
    const header = page.element();
    const wordmark = page.element(header);
    wordmark.focus();
    const keeper = focusKeeper();

    keeper.cover(page.active, [header]);
    header.inert = true;
    page.fixUpFocus();
    keeper.giveBack(page.active, page.body);
    expect(page.active).toBe(page.body);

    header.inert = false;
    keeper.giveBack(page.active, page.body);
    expect(page.active).toBe(wordmark);
  });

  it('forgets the element once the visitor has put focus somewhere else', () => {
    const page = new FakePage();
    const header = page.element();
    const wordmark = page.element(header);
    const cabinSwitch = page.element();
    wordmark.focus();
    const keeper = focusKeeper();
    keeper.cover(page.active, [header]);
    header.inert = true;
    page.fixUpFocus();

    cabinSwitch.focus();
    keeper.giveBack(page.active, page.body);
    expect(page.active).toBe(cabinSwitch);

    page.active = page.body;
    header.inert = false;
    keeper.giveBack(page.active, page.body);
    expect(page.active).toBe(page.body);
  });

  it('forgets the element when focus went elsewhere and came back to the body before it was reachable', () => {
    const page = new FakePage();
    const header = page.element();
    const wordmark = page.element(header);
    const readingHomeSwitch = page.element();
    wordmark.focus();
    const keeper = focusKeeper();
    keeper.cover(page.active, [header]);
    header.inert = true;
    page.fixUpFocus();

    readingHomeSwitch.focus();
    keeper.moved(page.active);
    page.active = page.body;
    header.inert = false;
    keeper.giveBack(page.active, page.body);

    expect(page.active).toBe(page.body);
  });

  it('keeps the element when focus moves onto it', () => {
    const page = new FakePage();
    const header = page.element();
    const wordmark = page.element(header);
    wordmark.focus();
    const keeper = focusKeeper();
    keeper.cover(page.active, [header]);
    header.inert = true;
    keeper.moved(page.active);
    page.fixUpFocus();

    header.inert = false;
    keeper.giveBack(page.active, page.body);

    expect(page.active).toBe(wordmark);
  });

  it('keeps waiting while the element still holds focus before the browser moves it off the inert element', () => {
    const page = new FakePage();
    const header = page.element();
    const wordmark = page.element(header);
    wordmark.focus();
    const keeper = focusKeeper();
    keeper.cover(page.active, [header]);
    header.inert = true;

    keeper.giveBack(page.active, page.body);
    page.fixUpFocus();
    header.inert = false;
    keeper.giveBack(page.active, page.body);

    expect(page.active).toBe(wordmark);
  });

  it('keeps nothing when focus was outside what goes inert', () => {
    const page = new FakePage();
    const main = page.element();
    const readingHomeSwitch = page.element();
    readingHomeSwitch.focus();
    const keeper = focusKeeper();

    keeper.cover(page.active, [main]);
    main.inert = true;
    page.active = page.body;
    main.inert = false;
    keeper.giveBack(page.active, page.body);

    expect(page.active).toBe(page.body);
  });
});

describe('focusHandoff', () => {
  it('gives focus to the control that arrives when the one that left held it', () => {
    const page = new FakePage();
    const stage = page.element();
    const back = page.element(stage);
    const cabinSwitch = page.element();
    back.focus();
    const handoff = focusHandoff();

    handoff.leave(stage, page.active);
    stage.connected = false;
    page.fixUpFocus();
    handoff.arrive(cabinSwitch);

    expect(page.active).toBe(cabinSwitch);
  });

  it('leaves focus alone when the control that left did not hold it', () => {
    const page = new FakePage();
    const readingHomeSwitch = page.element();
    const wordmark = page.element();
    const cabinSwitch = page.element();
    wordmark.focus();
    const handoff = focusHandoff();

    handoff.leave(readingHomeSwitch, page.active);
    handoff.arrive(cabinSwitch);

    expect(page.active).toBe(wordmark);
  });

  it('hands focus over once', () => {
    const page = new FakePage();
    const readingHomeSwitch = page.element();
    const cabinSwitch = page.element();
    const later = page.element();
    readingHomeSwitch.focus();
    const handoff = focusHandoff();

    handoff.leave(readingHomeSwitch, page.active);
    handoff.arrive(cabinSwitch);
    page.active = page.body;
    handoff.arrive(later);

    expect(page.active).toBe(page.body);
  });
});

describe('handFocus', () => {
  it('gives focus to the control when focus is inside the holder that leaves', () => {
    const page = new FakePage();
    const header = page.element();
    const domeLightsToggle = page.element(header);
    const themeToggle = page.element(header);
    domeLightsToggle.focus();

    handFocus(domeLightsToggle, page.active, themeToggle);

    expect(page.active).toBe(themeToggle);
  });

  it('leaves focus alone when it is outside the holder that leaves', () => {
    const page = new FakePage();
    const header = page.element();
    const domeLightsToggle = page.element(header);
    const themeToggle = page.element(header);
    const wordmark = page.element(header);
    wordmark.focus();

    handFocus(domeLightsToggle, page.active, themeToggle);

    expect(page.active).toBe(wordmark);
  });

  it('leaves focus alone when there is no control to take it', () => {
    const page = new FakePage();
    const domeLightsToggle = page.element();
    domeLightsToggle.focus();

    handFocus(domeLightsToggle, page.active, null);

    expect(page.active).toBe(domeLightsToggle);
  });
});
