import type { LiftRefusal, SnapBackReason } from './interaction/drag-machine';
import type { MutationFailure } from './run-store';

export type DragNotice = SnapBackReason | LiftRefusal;

const DRAG_NOTICE: Readonly<Record<DragNotice, string>> = {
  PLACEMENT_OUT_OF_BOUNDS: 'Ra ngoài lưới 7×9, món quay về chỗ cũ.',
  PLACEMENT_ON_LOCKED_CELL: 'Có ô bị khóa (chưa có Túi), món quay về chỗ cũ.',
  PLACEMENT_OVERLAPS_MULTIPLE: 'Đè lên từ 2 món trở lên, món quay về chỗ cũ.',
  PLACEMENT_OVERLAPS_BAG: 'Túi không được đè lên Túi khác.',
  STORAGE_FULL: 'Storage Box đã đủ 12 mục.',
  NOT_ENOUGH_GOLD: 'Không đủ Vàng.',
  NOT_SELLABLE: 'Túi này không bán được.',
  NOT_OWNED: 'Món trong Shop chưa mua nên không bán được.',
  NO_DROP_ZONE: 'Thả ra ngoài, món quay về chỗ cũ.',
  BAG_STAYS_ON_GRID: 'Túi trong Balo chỉ rời lưới khi bán.',
  OFFER_CHANGED: 'Ô Shop đã đổi món, món quay về chỗ cũ.',
  BAG_NOT_EMPTY: 'Túi còn đồ, không nhấc được.',
  NOT_MOVABLE: 'Túi này không di chuyển được.',
  BAG_MODE_REQUIRED: 'Bật Bag Mode để kéo Túi.',
  ITEM_MODE_REQUIRED: 'Tắt Bag Mode để kéo đồ.',
};

export function dragNoticeText(notice: DragNotice): string {
  return DRAG_NOTICE[notice];
}

export const HALTED_TEXT =
  'Máy chủ trả dữ liệu sai hợp đồng, đã ngừng gửi thao tác. Hãy tải lại trang (F5).';

export function failureText(failure: MutationFailure): string {
  return failure.kind === 'REJECTED'
    ? `Máy chủ từ chối (${failure.status} ${failure.code}), đã quay về trạng thái của máy chủ.`
    : `Không gửi được thao tác (${failure.message}), đã quay về trạng thái của máy chủ.`;
}
