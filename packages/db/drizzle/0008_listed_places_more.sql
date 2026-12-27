ALTER TABLE "listed_places" ADD COLUMN "main" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Other districts (Gldani, Dighomi, Sanzona, Vera, Mtatsminda, Chugureti, Isani, Ortachala): 20 salons and 5 game rooms, the same fields from the same source (2026-12-28).
INSERT INTO "listed_places" ("id", "name", "category", "phone", "address", "lat", "lng", "source", "sort") VALUES
  ('01a2b96f-d3f3-78b5-b8b7-cd62d792cbdc', 'Berberis Academy', 'salon', '+995596574646', 'ომარ ხიზანიშვილის ქუჩა 39a, თბილისი', 41.7933896, 44.8183293, 'google_maps', 201),
  ('01a2b96f-d3f4-73ef-bdfa-dc2eb9dcd79d', 'სილამაზის სალონი L&B', 'salon', '+995593698322', 'გიორგი შატბერაშვილის ქუჩა 5, თბილისი', 41.7050583, 44.7752049, 'google_maps', 202),
  ('01a2b96f-d3f5-71f1-af06-3e1fb249e63b', 'ნათიას სილამაზის სალონი', 'salon', '+995551192222', 'ვაზისუბანი, მე-2 მიკრორაიონი, კორპუსი 13, თბილისი', 41.7046475, 44.8429675, 'google_maps', 203),
  ('01a2b96f-d3f6-70c2-baaf-e680a639fd36', 'სილამაზის სალონი NX', 'salon', '+995555379918', 'აპოლონ ჯინჭარაძის ქუჩა 8, თბილისი', 41.7639791, 44.7907571, 'google_maps', 204),
  ('01a2b96f-d3f7-71af-bc8f-755c9190a138', 'Dadiani Gaming', 'internet_cafe', '+995557999162', 'ცოტნე დადიანის ქუჩა 35, თბილისი', 41.7232736, 44.8006232, 'google_maps', 205),
  ('01a2b96f-d3f8-7521-af34-f1acf6a0b97f', 'Beauty Salon KATE', 'salon', '+995597794033', 'ომარ ხიზანიშვილის ქუჩა 24, თბილისი', 41.7928965, 44.8156516, 'google_maps', 206),
  ('01a2b96f-d3f9-7e37-99f9-b4f0c33c907c', 'COS.MED aesthetic studio', 'salon', '+995511507056', 'ზაქარია ფალიაშვილის ქუჩა 5, თბილისი', 41.7084276, 44.776645, 'google_maps', 207),
  ('01a2b96f-d3fa-70de-84d7-b3d28e6daeec', 'La Muse Aesthetic', 'salon', '+995511233399', 'გორგასლის ქუჩა 63, თბილისი', 41.6775254, 44.8245986, 'google_maps', 208),
  ('01a2b96f-d3fb-7d7b-b9a5-59bf42cbc112', 'Good Look', 'salon', '+995555414000', 'მირიან მეფის ქუჩა 9, თბილისი', 41.7877737, 44.7610113, 'google_maps', 209),
  ('01a2b96f-d3fc-71ae-983f-9bb5c7fdff46', 'Play Game’s Mukhiani', 'internet_cafe', '+995599241569', 'ნოდარ დუმბაძის გამზირი 21, თბილისი', 41.7862453, 44.8360449, 'google_maps', 210),
  ('01a2b96f-d3fd-71bb-911b-5292fc210fc8', 'Nail Beauty', 'salon', '+995598312525', 'ომარ ხიზანიშვილის ქუჩა 37-41, თბილისი', 41.7942085, 44.8184166, 'google_maps', 211),
  ('01a2b96f-d3fe-7e01-85a4-65f834a08f5e', 'Color Sekta Beauty Studio', 'salon', '+995555522221', 'გუდაურის ქუჩა 4, თბილისი', 41.7056394, 44.7821979, 'google_maps', 212),
  ('01a2b96f-d3ff-782f-af9c-f280d42f1a89', 'A-STUDIO', 'salon', '+995593345681', 'ჯუმბერ ლეჟავას ქუჩა, კრედო ბანკის გვერდით, თბილისი', 41.7051836, 44.8493869, 'google_maps', 213),
  ('01a2b96f-d400-7e7e-a14c-f7a30ff34c76', 'აურა სილამაზის სალონი', 'salon', '+995577567778', 'ცამეტი ასურელი მამის ქუჩა 39, თბილისი', 41.7766616, 44.7427143, 'google_maps', 214),
  ('01a2b96f-d401-7ca5-adf3-d7ad4d1ac3c8', 'Game Club', 'internet_cafe', '+995558544099', 'მიხეილ ჯავახიშვილის ქუჩა 8, თბილისი', 41.7052624, 44.791498, 'google_maps', 215),
  ('01a2b96f-d402-7e0b-b7db-e6e1968cad3e', 'მელანჟი გლდანი', 'salon', '+995555025765', 'ალეკო გობრონიძის ქუჩა 18, თბილისი', 41.7882852, 44.818955, 'google_maps', 216),
  ('01a2b96f-d404-78ec-b5e2-14327b423863', 'SELF LOVE', 'salon', '+995598878881', 'ქუთათელაძის ქუჩა 10, თბილისი', 41.7067342, 44.7753029, 'google_maps', 217),
  ('01a2b96f-d405-77c1-85f6-594b31437d7f', 'სილამაზის სალონი Nj', 'salon', '+995568932833', 'აპოლონ ჯინჭარაძის ქუჩა 6, თბილისი', 41.7638486, 44.7905403, 'google_maps', 218),
  ('01a2b96f-d406-7df5-8f4f-3d4eeceb06d8', 'Salon Lux', 'salon', '+995322430002', 'კონსტანტინე ლესელიძის ქუჩა 13, თბილისი', 41.8058322, 44.8265444, 'google_maps', 219),
  ('01a2b96f-d407-7719-bd34-e81de99a4809', 'URBAN Game Room', 'internet_cafe', '+995571025465', 'დავით გურამიშვილის გამზირი 23, თბილისი', 41.7616254, 44.7885336, 'google_maps', 220),
  ('01a2b96f-d408-7326-9d3f-9ca5a3b2813a', 'L. Studio', 'salon', '+995599205320', 'ბარნოვის ქუჩა 86, თბილისი', 41.7071183, 44.7763548, 'google_maps', 221),
  ('01a2b96f-d409-7dd9-b06d-069879baf499', 'სილამაზის სალონი Teka', 'salon', '+995598150707', 'ერწოს ქუჩა 11b, თბილისი', 41.7635222, 44.7865317, 'google_maps', 222),
  ('01a2b96f-d40a-7455-ac75-0b091582f253', 'N Beauty', 'salon', '+995598920010', 'გლდანი, ა მიკრორაიონი, კორპუსი 53, თბილისი', 41.7933454, 44.814263, 'google_maps', 223),
  ('01a2b96f-d40b-7ffd-ad62-5ccf67f990af', 'BEAUTY SALON SDD', 'salon', '+995592433333', 'ქერჩის ქუჩა 20ა, თბილისი', 41.7954622, 44.8089828, 'google_maps', 224),
  ('01a2b96f-d40c-718e-9e93-c086f6ba9de1', 'Game World', 'internet_cafe', '+995555123553', 'სოფრომ მგალობლიშვილის ქუჩა 1, თბილისი', 41.7325254, 44.7673364, 'google_maps', 225);
--> statement-breakpoint
-- The home map opens on this place (owner's choice); it is also the first entry of the list.
UPDATE "listed_places" SET "main" = true, "sort" = -1 WHERE "source" = 'google_maps' AND "name" = 'Gaming Room Mirage';
