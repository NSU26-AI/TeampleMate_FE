// termRange: 시간표 확정 때 보내는 반복 기간(확정일부터 15주). 순수 함수라 날짜 문자열만 주입해 확인해요.
import { describe, expect, it } from 'vitest';
import { termRange } from './date';

describe('termRange', () => {
  it('validFrom은 받은 날짜 그대로, validUntil은 105일(15주) 뒤예요', () => {
    expect(termRange('2026-11-22')).toEqual({ validFrom: '2026-11-22', validUntil: '2027-03-07' });
  });
  it('월말을 넘어가요', () => {
    expect(termRange('2026-09-01')).toEqual({ validFrom: '2026-09-01', validUntil: '2026-12-15' });
  });
  it('연말을 넘어가요', () => {
    expect(termRange('2026-12-16')).toEqual({ validFrom: '2026-12-16', validUntil: '2027-03-31' });
  });
  it('윤년 2월 29일을 지나요', () => {
    expect(termRange('2027-11-20')).toEqual({ validFrom: '2027-11-20', validUntil: '2028-03-04' });
    expect(termRange('2028-02-29')).toEqual({ validFrom: '2028-02-29', validUntil: '2028-06-13' });
  });
  it('항상 105일 차이예요', () => {
    for (const d of ['2026-01-01', '2027-12-31', '2028-02-28']) {
      const { validFrom, validUntil } = termRange(d);
      const diff = (Date.parse(validUntil) - Date.parse(validFrom)) / 86400000;
      expect(diff).toBe(105);
    }
  });
});
