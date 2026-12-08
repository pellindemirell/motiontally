import { TestBed } from '@angular/core/testing';
import { App, errorMessage, percentile95, VideoLoadError } from './app';
import { defaultLang, STRINGS } from './i18n';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('MotionTally');
  });
});

describe('percentile95', () => {
  it('handles empty input', () => expect(percentile95([])).toBe(0));
  it('returns the value at the 95th percentile', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile95(values)).toBe(95);
  });
  it('does not mutate its input', () => {
    const values = [3, 1, 2];
    percentile95(values);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe('errorMessage', () => {
  const t = STRINGS.tr.errors;
  it('explains a denied permission', () => {
    expect(errorMessage(new DOMException('x', 'NotAllowedError'), t)).toBe(t.denied);
  });
  it('explains a missing camera', () => {
    expect(errorMessage(new DOMException('x', 'NotFoundError'), t)).toBe(t.noCamera);
  });
  it('explains an unplayable video', () => {
    expect(errorMessage(new VideoLoadError(), t)).toBe(t.video);
  });
  it('falls back to the raw message', () => {
    expect(errorMessage(new Error('boom'), t)).toContain('boom');
  });
});

describe('i18n', () => {
  it('picks Turkish only for Turkish browsers', () => {
    expect(defaultLang('tr-TR')).toBe('tr');
    expect(defaultLang('en-US')).toBe('en');
    expect(defaultLang(undefined)).toBe('en');
  });
  it('switches the page language', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const before = el.querySelector('header p')?.textContent;
    (el.querySelector('header button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('header p')?.textContent).not.toBe(before);
    expect([STRINGS.tr.tagline, STRINGS.en.tagline]).toContain(
      el.querySelector('header p')?.textContent?.trim(),
    );
  });
});
