import { TestBed } from '@angular/core/testing';
import { App, cameraErrorMessage, percentile95 } from './app';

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

describe('cameraErrorMessage', () => {
  it('explains a denied permission', () => {
    expect(cameraErrorMessage(new DOMException('x', 'NotAllowedError'))).toContain('izni verilmedi');
  });
  it('explains a missing camera', () => {
    expect(cameraErrorMessage(new DOMException('x', 'NotFoundError'))).toContain('bulunamadı');
  });
  it('falls back to the raw message', () => {
    expect(cameraErrorMessage(new Error('boom'))).toContain('boom');
  });
});
