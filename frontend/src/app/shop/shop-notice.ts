import { DRAG_NOTICE_TEXT, MUTATION_TEXT } from '../i18n/strings.vi';
import type { LiftRefusal, SnapBackReason } from './interaction/drag-machine';
import type { MutationFailure } from './run-store';
export type DragNotice = SnapBackReason | LiftRefusal;
const DRAG_NOTICE: Readonly<Record<DragNotice, string>> = DRAG_NOTICE_TEXT;
export function dragNoticeText(notice: DragNotice): string {
  return DRAG_NOTICE[notice];
}
export const HALTED_TEXT = MUTATION_TEXT.halted;
export function failureText(failure: MutationFailure): string {
  if (failure.kind !== 'REJECTED') {
    return MUTATION_TEXT.unsent(failure.message);
  }
  if (failure.code === 'RATE_LIMITED') return MUTATION_TEXT.rateLimited;
  if (failure.code === 'FORBIDDEN') return MUTATION_TEXT.forbidden;
  return MUTATION_TEXT.rejected(failure.status, failure.code);
}
