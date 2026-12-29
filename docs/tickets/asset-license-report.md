# Báo cáo bản quyền sprite (Phase 5 U6)

Ticket: `docs/tickets/phase-5.md` mục U6. Báo cáo này chỉ ghi nhận. Không asset, code hay dữ liệu `catalog/` nào bị xóa hoặc sửa. Đây là đánh giá rủi ro của dự án, không phải ý kiến pháp lý.

## Phạm vi và cách đọc

- 101 dòng, mỗi file sprite 1 dòng: 84 món của `catalog/items.json` (46 gốc, 26 món ghép, 12 Relic; 12 Subclass trong `catalog/subclasses.json` dùng sprite Relic cùng mã), 9 Túi của `catalog/bags.json`, 4 icon Class `sprites/<CLASS>.png` của `catalog/classes.json` và 4 nhân vật `sprites/heroes/<CLASS>.png`. Danh sách file lấy từ `tools/tests/test_sprites.py`, test này bắt mọi mã catalog phải có sprite. Thư mục không được liệt kê bằng shell (phiên này không có shell).
- `sprites/` = `frontend/public/assets/sprites/`.
- **License ghi nhận.** `frontend/public/assets/ui/LICENSES.md` chỉ phủ `ui/`, không có dòng nào cho `sprites/`, và `sprites/` không có file license riêng. GDD 7.2 ghi sprite món là "ảnh gốc sinh từ AI" chạy qua `tools/pixelize.py`, ảnh gốc nằm ở `raw-assets/` (gitignored), không ghi công cụ AI hay prompt; nhân vật Class do user vẽ tay.
  - `Chưa ghi · AI`: không có dòng license; GDD 7.2 ghi nguồn là ảnh AI.
  - `Chưa ghi · user vẽ tay`: không có dòng license; GDD 7.2 ghi user vẽ tay.
  - Ảnh do AI sinh ra không xóa quyền của chủ meme gốc: sprite giống con mèo, nhân vật hay người thật vẫn là tác phẩm phái sinh hoặc dùng hình ảnh của họ.
- **Rủi ro.**
  - `Cao`: sprite mô phỏng nhận ra được một nhân vật có tác giả xác định, con mèo thật hay người thật đã được khai thác thương mại hoặc có tiền lệ kiện, và tên món trùng tên meme.
  - `Trung bình`: meme từ ảnh mèo thật có chủ nhưng ít khai thác thương mại hoặc chưa xác minh được nguồn, hoặc tên / hình có nhãn hiệu thương mại.
  - `Thấp`: đồ vật, món ăn, văn hóa chung, hoặc nhân vật tự thiết kế.
- **Đã xem.** `Có` nghĩa là sprite đã được mở và xem trong phiên này. `Không` nghĩa là chưa xem được vì phiên đã chạm giới hạn ảnh, nên dòng đó chỉ đánh giá theo tên, meme gốc và công thức.
- "Cần xác minh" nghĩa là chưa kiểm được nguồn gốc meme trong phiên này (không tra web).

## Bảng sprite

| # | Code | File | Nguồn meme / nhân vật thật | License ghi nhận | Rủi ro | Đã xem | Đề xuất mèo tự thiết kế |
|:-:|:--|:--|:--|:--|:-:|:-:|:--|
| 1 | `POP_CAT` | `sprites/POP_CAT.png` | Pop Cat: mèo thật tên Oatmeal, ảnh của chủ (2020). Sprite mèo há miệng tròn, đúng tư thế meme | Chưa ghi · AI | Cao | Có | "Mèo Mướp Thổi Kẹo Gum": mèo mướp xám vằn đeo yếm, thổi bong bóng kẹo hồng; tiếng "pop" đến từ bong bóng vỡ |
| 2 | `BIRD_EYE_CHILI` | `sprites/BIRD_EYE_CHILI.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 3 | `HONEYCOMB_SANDAL` | `sprites/HONEYCOMB_SANDAL.png` | Không (dép tổ ong phổ thông) | Chưa ghi · AI | Thấp | Có | Giữ |
| 4 | `RUBY_GEM` | `sprites/RUBY_GEM.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 5 | `BELUGA` | `sprites/BELUGA.png` | Beluga: ảnh mèo trắng làm avatar kênh YouTube "Beluga" (meme Discord); chủ ảnh cần xác minh | Chưa ghi · AI | Trung bình | Không | "Mèo Trắng Chủ Tiệm Vàng": mèo trắng mắt hí, kính gọng vàng, khác hẳn ảnh avatar |
| 6 | `PIGGY_BANK` | `sprites/PIGGY_BANK.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 7 | `FOUR_LEAF_CLOVER` | `sprites/FOUR_LEAF_CLOVER.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 8 | `MOTORBIKE_HELMET` | `sprites/MOTORBIKE_HELMET.png` | Không (không thấy logo) | Chưa ghi · AI | Thấp | Có | Giữ |
| 9 | `CARDBOARD_ARMOR` | `sprites/CARDBOARD_ARMOR.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 10 | `BANANA_CAT` | `sprites/BANANA_CAT.png` | Banana Cat: meme mèo mặc đồ chuối mếu khóc; nguồn gốc ảnh cần xác minh. Sprite mặc bộ chuối, mắt rưng rưng | Chưa ghi · AI | Trung bình | Có | "Mèo Áo Mưa Xoài": mèo mướp mặc áo mưa vàng có cuống xoài, khóc thành vũng nước |
| 11 | `EMERALD_GEM` | `sprites/EMERALD_GEM.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 12 | `FEATHER_DUSTER` | `sprites/FEATHER_DUSTER.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 13 | `POWER_BANK` | `sprites/POWER_BANK.png` | Không (không thấy hãng) | Chưa ghi · AI | Thấp | Có | Giữ |
| 14 | `MEDICAL_MASK` | `sprites/MEDICAL_MASK.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 15 | `HUH_CAT` | `sprites/HUH_CAT.png` | Huh Cat: clip mèo thật kèm tiếng "huh?"; chủ clip cần xác minh | Chưa ghi · AI | Trung bình | Không | "Mèo Xiêm Hả?": mèo xiêm mắt tròn xoe, tai cụp, dấu `?` pixel trên đầu |
| 16 | `DRIED_FISH` | `sprites/DRIED_FISH.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 17 | `EL_GATO` | `sprites/EL_GATO.png` | El Gato: meme ảnh mèo thật; nguồn cần xác minh | Chưa ghi · AI | Trung bình | Không | "Mèo Hiệp Sĩ Ruộng": mèo vàng đội nón cời, cầm dao rựa gỗ |
| 18 | `BUBBLE_MILK_TEA` | `sprites/BUBBLE_MILK_TEA.png` | Không (ly không logo) | Chưa ghi · AI | Thấp | Có | Giữ |
| 19 | `POT_LID_SHIELD` | `sprites/POT_LID_SHIELD.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 20 | `BONGO_CAT` | `sprites/BONGO_CAT.png` | Bongo Cat: hình minh họa của @StrayRogue (2018) dựa trên mèo vẽ của @DitzyFlama; có game thương mại "Bongo Cat" trên Steam | Chưa ghi · AI | Cao | Không | "Mèo Đánh Trống Trường": mèo tam thể vẽ pixel đầy đủ (không line-art tối giản), gõ trống trường gỗ |
| 21 | `PIXEL_PIG_SPEAR` | `sprites/PIXEL_PIG_SPEAR.png` | Không (cây giáo) | Chưa ghi · AI | Thấp | Có | Giữ |
| 22 | `POP_CAT_FLAMETHROWER` | `sprites/POP_CAT_FLAMETHROWER.png` | Kế thừa Pop Cat (công thức `POP_CAT` + `BIRD_EYE_CHILI`) | Chưa ghi · AI | Cao | Không | "Mèo Mướp Thổi Kẹo Gum" phun bong bóng lửa |
| 23 | `SACRED_FLAME_SANDAL` | `sprites/SACRED_FLAME_SANDAL.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 24 | `TYCOON_BELUGA` | `sprites/TYCOON_BELUGA.png` | Kế thừa Beluga | Chưa ghi · AI | Trung bình | Không | "Mèo Trắng Chủ Tiệm Vàng" ôm heo đất |
| 25 | `SPIKED_HELMET` | `sprites/SPIKED_HELMET.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 26 | `VENOM_KING_BANANA_CAT` | `sprites/VENOM_KING_BANANA_CAT.png` | Kế thừa Banana Cat | Chưa ghi · AI | Trung bình | Không | "Mèo Áo Mưa Xoài" khóc nước mắt xanh độc, đội vương miện |
| 27 | `ELECTRIC_FEATHER_DUSTER` | `sprites/ELECTRIC_FEATHER_DUSTER.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 28 | `THUMBS_UP_CAT` | `sprites/THUMBS_UP_CAT.png` | Thumbs Up Cat: ảnh mèo thật ghép ngón cái người; nguồn cần xác minh | Chưa ghi · AI | Trung bình | Không | "Mèo Ổn Mà": mèo vàng cười híp, giơ bàn chân mèo có đệm thịt, không có ngón tay người |
| 29 | `DEV_CAT` | `sprites/DEV_CAT.png` | Không có meme tên này, nhưng sprite có khuôn mặt giống mặt người đeo kính; không xác định được là ai | Chưa ghi · AI | Trung bình | Có | "Mèo Code Dạo": mặt mèo hoàn toàn, kính cận, laptop dán sticker cá khô |
| 30 | `CRYING_CAT` | `sprites/CRYING_CAT.png` | Crying Cat: ảnh mèo thật chỉnh mắt ngấn nước; nguồn cần xác minh | Chưa ghi · AI | Trung bình | Không | "Mèo Mít Ướt": mèo xám, nước mắt phun thành 2 vòi như vòi nước, mắt vẽ kiểu pixel |
| 31 | `SMUDGE_CAT` | `sprites/SMUDGE_CAT.png` | Smudge: mèo thật của Miranda Rose Lamb, nửa phải meme "Woman Yelling at a Cat" (2019), có tài khoản và hàng hóa chính thức. Sprite mèo trắng ngồi sau đĩa rau, đúng bố cục ảnh gốc | Chưa ghi · AI | Cao | Có | "Mèo Xám Bàn Nhậu": mèo xám mập ngồi ghế nhựa đỏ, liếc đĩa ốc luộc, mặt khinh khỉnh |
| 32 | `MAFIA_CAT` | `sprites/MAFIA_CAT.png` | Không có meme "Mafia Cat" cụ thể, nhưng sprite có mặt cau có giống Grumpy Cat (mèo thật Tardar Sauce; Grumpy Cat Ltd thắng kiện bản quyền và nhãn hiệu năm 2018) | Chưa ghi · AI | Cao | Có | "Mèo Đại Ca Chợ Lớn": mèo mun rách 1 tai, áo sơ mi hoa, dây chuyền vàng, mặt lạnh nhưng không cau mày kiểu Grumpy |
| 33 | `MAXWELL_CAT` | `sprites/MAXWELL_CAT.png` | Maxwell: meme mèo đen yếm trắng xoay vòng, dựng từ mô hình 3D "Dingus" trên Sketchfab (license cần xác minh). Sprite mèo đen yếm trắng nằm | Chưa ghi · AI | Trung bình | Có | "Mèo Mướp Quay Đĩa Than": mèo cam vằn xoay trên mâm đĩa than |
| 34 | `NYAN_CAT` | `sprites/NYAN_CAT.png` | Nyan Cat: nhân vật của Chris Torres (2011), thân bánh Pop-Tart kéo cầu vồng; Torres giữ quyền và đã kiện (vụ Scribblenauts 2013, hòa giải). Sprite chép đúng thiết kế | Chưa ghi · AI | Cao | Có | "Mèo Bánh Da Lợn": thân là miếng bánh da lợn nhiều tầng, kéo dải lụa ngũ sắc thay cầu vồng |
| 35 | `KEYBOARD_CAT` | `sprites/KEYBOARD_CAT.png` | Keyboard Cat: mèo Fatso của Charlie Schmidt (video 1984); Schmidt cùng Torres kiện vụ Scribblenauts 2013 | Chưa ghi · AI | Cao | Không | "Mèo Đàn Organ Đám Cưới": mèo béo áo dài khăn xếp, chơi đàn organ hội chợ |
| 36 | `GIGACHAD_CAT` | `sprites/GIGACHAD_CAT.png` | Gigachad: ảnh người mẫu Ernest Khalimov do Krista Sudmalis chụp (hình ảnh người thật và ảnh có tác giả). Sprite thân cơ bắp gồng tay, tông tối như ảnh gốc | Chưa ghi · AI | Cao | Có | "Mèo Lực Sĩ Xà Đơn": mèo vằn cơ bắp mặc áo ba lỗ, nâng tạ bê tông, màu sáng ấm |
| 37 | `INSTANT_NOODLES` | `sprites/INSTANT_NOODLES.png` | Nhãn hiệu Hảo Hảo (Acecook Việt Nam) trong tên `vi` và `en`; gói đỏ cam có hình tôm | Chưa ghi · AI | Trung bình | Có | Gói "Mì Tôm Chua Cay" tự vẽ, tông xanh lá, hình mèo ôm tô; bỏ chữ "Hảo Hảo" |
| 38 | `ICED_MILK_COFFEE` | `sprites/ICED_MILK_COFFEE.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 39 | `SIZZLING_BANH_MI` | `sprites/SIZZLING_BANH_MI.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 40 | `BANANA_ICE_CREAM` | `sprites/BANANA_ICE_CREAM.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 41 | `ENERGY_DRINK` | `sprites/ENERGY_DRINK.png` | "Bò Húc" là tên gọi phổ biến của Red Bull tại Việt Nam (tên `vi`, `en` "Bull Energy Drink"); lon có hình bò đỏ | Chưa ghi · AI | Trung bình | Có | Lon "Nước Tăng Lực Trâu Điên": lon xanh lá, hình trâu nước, không có 2 con bò húc nhau |
| 42 | `PEARL_YOGURT` | `sprites/PEARL_YOGURT.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 43 | `BEEF_PHO` | `sprites/BEEF_PHO.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 44 | `COOL_SUNGLASSES` | `sprites/COOL_SUNGLASSES.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 45 | `BODY_PILLOW` | `sprites/BODY_PILLOW.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 46 | `GRAB_JACKET` | `sprites/GRAB_JACKET.png` | Nhãn hiệu Grab trong tên `vi` và `en`; áo xanh lá sọc phản quang, không thấy logo | Chưa ghi · AI | Trung bình | Có | "Áo Khoác Xe Ôm": áo cam sọc phản quang, bỏ chữ "Grab" khỏi tên |
| 47 | `HOLY_CONICAL_HAT` | `sprites/HOLY_CONICAL_HAT.png` | Không (nón lá) | Chưa ghi · AI | Thấp | Có | Giữ |
| 48 | `MECHANICAL_KEYBOARD` | `sprites/MECHANICAL_KEYBOARD.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 49 | `RGB_GAMING_MOUSE` | `sprites/RGB_GAMING_MOUSE.png` | Không (không thấy hãng) | Chưa ghi · AI | Thấp | Có | Giữ |
| 50 | `KARAOKE_SPEAKER` | `sprites/KARAOKE_SPEAKER.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 51 | `SAPPHIRE_GEM` | `sprites/SAPPHIRE_GEM.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 52 | `TOPAZ_GEM` | `sprites/TOPAZ_GEM.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 53 | `FROST_POP_CAT` | `sprites/FROST_POP_CAT.png` | Kế thừa Pop Cat (`POP_CAT` + `BANANA_ICE_CREAM`) | Chưa ghi · AI | Cao | Không | "Mèo Mướp Thổi Kẹo Gum" thổi bong bóng băng |
| 54 | `LEGENDARY_SANDAL` | `sprites/LEGENDARY_SANDAL.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 55 | `KEYBOARD_WARRIOR` | `sprites/KEYBOARD_WARRIOR.png` | Kế thừa Crying Cat (`CRYING_CAT` + `MECHANICAL_KEYBOARD`) | Chưa ghi · AI | Trung bình | Không | "Mèo Mít Ướt" gõ bàn phím cơ |
| 56 | `FULLSTACK_DEV_CAT` | `sprites/FULLSTACK_DEV_CAT.png` | Kế thừa Dev Cat; sprite mặt kiểu người đeo kính đọc sách, cạnh ly cà phê | Chưa ghi · AI | Trung bình | Có | "Mèo Code Dạo" với 2 màn hình và ly cà phê sữa đá |
| 57 | `INVINCIBLE_THUMBS_UP_CAT` | `sprites/INVINCIBLE_THUMBS_UP_CAT.png` | Kế thừa Thumbs Up Cat; sprite mèo giơ ngón cái cạnh bát sữa chua | Chưa ghi · AI | Trung bình | Có | "Mèo Ổn Mà" mặc áo giáp nón lá |
| 58 | `DJ_BONGO_CAT` | `sprites/DJ_BONGO_CAT.png` | Kế thừa Bongo Cat (`BONGO_CAT` + `KARAOKE_SPEAKER`) | Chưa ghi · AI | Cao | Không | "Mèo Đánh Trống Trường" đứng sau loa kẹo kéo đèn LED |
| 59 | `GODFATHER_MAFIA_CAT` | `sprites/GODFATHER_MAFIA_CAT.png` | Sprite mặt Grumpy Cat kèm mũ chóp, kính một mắt, tẩu thuốc | Chưa ghi · AI | Cao | Có | "Mèo Đại Ca Chợ Lớn" đội mũ phớt, đeo nhẫn vàng |
| 60 | `COSMIC_MAXWELL_CAT` | `sprites/COSMIC_MAXWELL_CAT.png` | Kế thừa Maxwell (`MAXWELL_CAT` + `ENERGY_DRINK`) | Chưa ghi · AI | Trung bình | Không | "Mèo Mướp Quay Đĩa Than" giữa dải thiên hà |
| 61 | `VAMPIRE_EL_GATO` | `sprites/VAMPIRE_EL_GATO.png` | Tên kế thừa El Gato; sprite là mèo cam con có cánh dơi, không giống ảnh meme | Chưa ghi · AI | Thấp | Có | Giữ hình; đổi tên theo `EL_GATO` nếu `EL_GATO` được thay |
| 62 | `VENOM_PIG_SPEAR` | `sprites/VENOM_PIG_SPEAR.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 63 | `ROYAL_PEARL_COFFEE` | `sprites/ROYAL_PEARL_COFFEE.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 64 | `SPICY_BANH_MI` | `sprites/SPICY_BANH_MI.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 65 | `SPECIAL_NOODLE_PHO` | `sprites/SPECIAL_NOODLE_PHO.png` | Không (tô phở, tên không có nhãn hiệu) | Chưa ghi · AI | Thấp | Có | Giữ |
| 66 | `FROST_POT_LID_SHIELD` | `sprites/FROST_POT_LID_SHIELD.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 67 | `TURBO_GRAB_JACKET` | `sprites/TURBO_GRAB_JACKET.png` | Nhãn hiệu Grab trong tên `vi` và `en`; không thấy logo | Chưa ghi · AI | Trung bình | Có | "Áo Khoác Xe Ôm Siêu Tốc", bỏ chữ "Grab" khỏi tên |
| 68 | `IMMORTAL_CONICAL_HAT` | `sprites/IMMORTAL_CONICAL_HAT.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 69 | `GODLY_GAMING_GEAR` | `sprites/GODLY_GAMING_GEAR.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 70 | `MIND_HACK_HUH_CAT` | `sprites/MIND_HACK_HUH_CAT.png` | Kế thừa Huh Cat; sprite mèo trắng đeo khẩu trang | Chưa ghi · AI | Trung bình | Có | "Mèo Xiêm Hả?" đeo khẩu trang và ăng-ten |
| 71 | `GALAXY_NYAN_CAT` | `sprites/GALAXY_NYAN_CAT.png` | Kế thừa Nyan Cat (`NYAN_CAT` + `BEEF_PHO`) | Chưa ghi · AI | Cao | Không | "Mèo Bánh Da Lợn" kéo dải Ngân Hà |
| 72 | `SUPREME_GIGACHAD_CAT` | `sprites/SUPREME_GIGACHAD_CAT.png` | Kế thừa Gigachad và Keyboard Cat (`GIGACHAD_CAT` + `KEYBOARD_CAT`) | Chưa ghi · AI | Cao | Không | "Mèo Lực Sĩ Xà Đơn" mặc áo choàng, đứng trên đàn organ |
| 73 | `DRIFT_KING` | `sprites/DRIFT_KING.png` | Không (Relic lốp xe lửa) | Chưa ghi · AI | Thấp | Có | Giữ |
| 74 | `PYRO_CAT` | `sprites/PYRO_CAT.png` | Không (Relic bật lửa) | Chưa ghi · AI | Thấp | Có | Giữ |
| 75 | `NITRO_CHAOS` | `sprites/NITRO_CHAOS.png` | Không (Relic bình xăng) | Chưa ghi · AI | Thấp | Có | Giữ |
| 76 | `SHARK_TYCOON` | `sprites/SHARK_TYCOON.png` | Không (Relic vây cá mập trên đống xu) | Chưa ghi · AI | Thấp | Có | Giữ |
| 77 | `GODFATHER` | `sprites/GODFATHER.png` | Tên `en` trùng tên phim "The Godfather"; sprite chỉ là mũ phớt | Chưa ghi · AI | Thấp | Có | Giữ |
| 78 | `GEM_MOGUL` | `sprites/GEM_MOGUL.png` | Không (Relic cúp đá quý) | Chưa ghi · AI | Thấp | Có | Giữ |
| 79 | `ABYSSAL_CRY` | `sprites/ABYSSAL_CRY.png` | Không (Relic khiên tím) | Chưa ghi · AI | Thấp | Có | Giữ |
| 80 | `NIGHT_OWL` | `sprites/NIGHT_OWL.png` | Không (Relic cánh dơi) | Chưa ghi · AI | Thấp | Có | Giữ |
| 81 | `FATIGUE_MONARCH` | `sprites/FATIGUE_MONARCH.png` | Không (Relic đồng hồ cát) | Chưa ghi · AI | Thấp | Có | Giữ |
| 82 | `OVERCLOCKER` | `sprites/OVERCLOCKER.png` | Không (Relic chip) | Chưa ghi · AI | Thấp | Có | Giữ |
| 83 | `ZERO_DAY_CAT` | `sprites/ZERO_DAY_CAT.png` | Không (Relic mũ trùm tai mèo) | Chưa ghi · AI | Thấp | Có | Giữ |
| 84 | `MECHA_FORGER` | `sprites/MECHA_FORGER.png` | Không (Relic bánh răng) | Chưa ghi · AI | Thấp | Có | Giữ |
| 85 | `STARTER_BACKPACK` | `sprites/STARTER_BACKPACK.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 86 | `CHAOS_POTTY_BAG` | `sprites/CHAOS_POTTY_BAG.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 87 | `RICH_CASH_SUITCASE` | `sprites/RICH_CASH_SUITCASE.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 88 | `EMO_TEAR_POUCH` | `sprites/EMO_TEAR_POUCH.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 89 | `TECH_CHARGER_BACKPACK` | `sprites/TECH_CHARGER_BACKPACK.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 90 | `LEATHER_POUCH` | `sprites/LEATHER_POUCH.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 91 | `BELT_POUCH` | `sprites/BELT_POUCH.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 92 | `LONG_BACKPACK` | `sprites/LONG_BACKPACK.png` | Không | Chưa ghi · AI | Thấp | Có | Giữ |
| 93 | `HASTE_POUCH` | `sprites/HASTE_POUCH.png` | Không (tên chung) | Chưa ghi · AI | Thấp | Không | Giữ |
| 94 | `CHAOS` (icon Class) | `sprites/CHAOS.png` | Không (kính râm, chai, lửa) | Chưa ghi · AI | Thấp | Có | Giữ |
| 95 | `RICH` (icon Class) | `sprites/RICH.png` | Không (vương miện, tiền) | Chưa ghi · AI | Thấp | Có | Giữ |
| 96 | `EMO` (icon Class) | `sprites/EMO.png` | Không (mây mưa) | Chưa ghi · AI | Thấp | Có | Giữ |
| 97 | `TECH` (icon Class) | `sprites/TECH.png` | Không rõ (chưa xem) | Chưa ghi · AI | Thấp | Không | Giữ nếu không phải meme |
| 98 | `CHAOS` (nhân vật) | `sprites/heroes/CHAOS.png` | Không (mèo cam áo da, cờ lê) | Chưa ghi · user vẽ tay | Thấp | Có | Giữ |
| 99 | `RICH` (nhân vật) | `sprites/heroes/RICH.png` | Không (mèo tam thể vest, vương miện) | Chưa ghi · user vẽ tay | Thấp | Có | Giữ |
| 100 | `EMO` (nhân vật) | `sprites/heroes/EMO.png` | Không (mèo cam áo hoodie tím khóc) | Chưa ghi · user vẽ tay | Thấp | Có | Giữ |
| 101 | `TECH` (nhân vật) | `sprites/heroes/TECH.png` | Không (mèo mướp kính bảo hộ, cờ lê điện) | Chưa ghi · user vẽ tay | Thấp | Có | Giữ |

Tổng: `13` dòng `Cao`, `19` dòng `Trung bình`, `69` dòng `Thấp`. 18 dòng `Đã xem: Không` cần user mở ảnh để chốt mức.

## Tóm tắt rủi ro cao

13 sprite ở 6 nhóm. Mỗi nhóm có chủ quyền xác định và sprite nhận ra được ngay. Nyan Cat (`NYAN_CAT`, `GALAXY_NYAN_CAT`) chép đúng thiết kế của Chris Torres. Keyboard Cat (`KEYBOARD_CAT`, và `SUPREME_GIGACHAD_CAT` qua công thức) là mèo của Charlie Schmidt. Torres và Schmidt đã cùng kiện vụ Scribblenauts năm 2013. Grumpy Cat không có món nào mang tên, nhưng mặt mèo trong `MAFIA_CAT` và `GODFATHER_MAFIA_CAT` giống Grumpy Cat, và chủ Grumpy Cat đã thắng kiện năm 2018. `SMUDGE_CAT` tái tạo bố cục ảnh Smudge (mèo trắng sau đĩa rau). `GIGACHAD_CAT` và `SUPREME_GIGACHAD_CAT` dùng hình ảnh một người thật cùng ảnh có tác giả. `BONGO_CAT` và `DJ_BONGO_CAT` là hình minh họa có tác giả, đang có game thương mại. `POP_CAT`, `POP_CAT_FLAMETHROWER` và `FROST_POP_CAT` vẽ lại tư thế há miệng của mèo thật Oatmeal. Thứ tự thay đề xuất: Nyan Cat, Keyboard Cat, Grumpy Cat, Smudge, Gigachad, Bongo Cat, Pop Cat. Mỗi mèo thay thế dùng chung 1 nhân vật gốc cho món gốc và các món ghép của nó, để bộ sprite vẫn nhất quán.

## Việc còn mở (không làm trong U6)

- Thay sprite, đổi tên `name.vi` / `name.en` hoặc đổi mã `ItemCode` đều chạm `catalog/`, GDD 5.x, Phụ lục và sprite, nên là ticket riêng. Theo "Quy trình lô U", xóa asset là điểm dừng phải hỏi user.
- `sprites/` chưa có file license nào. Đề xuất thêm `sprites/LICENSES.md` ghi công cụ AI, ngày sinh, người duyệt cho từng sprite, như `ui/LICENSES.md` đã làm cho ảnh Gemini.
- 18 dòng chưa xem ảnh và các nguồn ghi "cần xác minh" cần được kiểm lại trước khi phát hành công khai.
