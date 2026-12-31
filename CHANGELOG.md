# Changelog

## [0.23.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.23.0...idea-dump-v0.23.1) (2026-12-31)


### Bug Fixes

* align film migration versions with Supabase history ([54fc8a6](https://github.com/Kirbyyy81/idea-dump/commit/54fc8a63e8b806ce3c4a4475d6adf6d7f74ca8db))
* cover film workflows and preserve cropped labels ([8b7616c](https://github.com/Kirbyyy81/idea-dump/commit/8b7616c65a13540ed2e2f5ec0ff8228b9e4b9d26))
* cover NFC inventory quick actions and usage retries in Vitest ([848aa2a](https://github.com/Kirbyyy81/idea-dump/commit/848aa2ad6a5b73dcaa5c2326636ac7385b50d4fa))
* extract payment merchants and paid totals without losing voucher learning ([15ba2c4](https://github.com/Kirbyyy81/idea-dump/commit/15ba2c423ee438a721cc7fc6c4cd9e197761e7b9))
* include entry and exit stations in rail screenshot notes ([9de38e3](https://github.com/Kirbyyy81/idea-dump/commit/9de38e3491f7b79a1d994ff197964cd89d91a63e))
* let notification rules assign a fixed merchant and category ([c2aee2a](https://github.com/Kirbyyy81/idea-dump/commit/c2aee2a51626d725761296fb7f261cd137996783))
* mark film processed when Drive sync finds photos ([b00316d](https://github.com/Kirbyyy81/idea-dump/commit/b00316d65783c4f4d623b5521451be7c68e02e54))
* open inventory quick actions from a single NFC shelf link ([e7067dc](https://github.com/Kirbyyy81/idea-dump/commit/e7067dc5062aff8ca9f2616533367b38ee8e130f))
* patch minimatch and ws to clear web dependency audits ([99bec94](https://github.com/Kirbyyy81/idea-dump/commit/99bec94a37041afd6e01fba85edba26c2da10b0c))
* patch minimatch for CI audits ([0eb3910](https://github.com/Kirbyyy81/idea-dump/commit/0eb39102837bd89f503896dbce6e6f436872f0ab))
* patch ws for web dependency audits ([9bb6bc3](https://github.com/Kirbyyy81/idea-dump/commit/9bb6bc337691fa0e9619bb0515b5d4844446c64e))
* require explicit film stage changes ([bed77fa](https://github.com/Kirbyyy81/idea-dump/commit/bed77fa3b6fffb7fcbb4e010cbf32f2e2ce3d0fe))
* start film processing when a lab name is saved ([a87b3a0](https://github.com/Kirbyyy81/idea-dump/commit/a87b3a0696e7641b4139572049696d4cd7fcccc7))
* track disposable film cameras ([9da4cd3](https://github.com/Kirbyyy81/idea-dump/commit/9da4cd3c9dbc1c4d6dd123fa3ea0feac8f6742e1))
* update es-toolkit and postcss-selector-parser to clear web audits ([1630957](https://github.com/Kirbyyy81/idea-dump/commit/1630957e8d9eb6976850ea8c1e2da9224b6db66f))
* use a native dismiss button for the inventory sheet backdrop ([052b786](https://github.com/Kirbyyy81/idea-dump/commit/052b78637341fac59f932a0d974575370cac129f))

## [0.23.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.22.1...idea-dump-v0.23.0) (2026-12-22)


### Features

* maintain tracked source balances on payment changes and show dashboard cards ([b5c4418](https://github.com/Kirbyyy81/idea-dump/commit/b5c4418e032dc3bebd043fb6157cbbbcad7eaa1b))


### Bug Fixes

* align the source balance migration with Supabase history ([b36e7d7](https://github.com/Kirbyyy81/idea-dump/commit/b36e7d734497d163241d479f4764472fb1c516f6))
* open the full filtered transaction list from active budgets ([febf9e6](https://github.com/Kirbyyy81/idea-dump/commit/febf9e6c482e88442c7227c11da93bceb71a1b01))
* preserve transaction filters and search when returning from edits ([825cb1d](https://github.com/Kirbyyy81/idea-dump/commit/825cb1d5f1c07fccf1ec73c65180fd75e916f1e6))
* show a basketball icon for Sports transactions ([8bff0da](https://github.com/Kirbyyy81/idea-dump/commit/8bff0dae294da1e7a5994c75bccc3ef632856186))
* update parse5 and entities to clear the web dependency audit ([758967e](https://github.com/Kirbyyy81/idea-dump/commit/758967e7db987524ad537896bdb212b8b5444863))
* use a badminton racket for the Sports category ([12c5028](https://github.com/Kirbyyy81/idea-dump/commit/12c50287e2c25e58c50674616deebf8b0d05254f))

## [0.22.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.22.0...idea-dump-v0.22.1) (2026-12-20)


### Bug Fixes

* fit the transaction editor and save action on laptop screens ([fb2eaba](https://github.com/Kirbyyy81/idea-dump/commit/fb2eaba8988ea8d08d401256b72ec46226eb0f32))
* refresh the saved category after transfer linking and show it in the ledger ([da68dd5](https://github.com/Kirbyyy81/idea-dump/commit/da68dd5686d5e559f918249143c9945a49946f0b))

## [0.22.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.21.2...idea-dump-v0.22.0) (2026-12-19)


### Features

* keep payee categories manual and learn categories only for merchants ([c63fa67](https://github.com/Kirbyyy81/idea-dump/commit/c63fa67fe917caa1957f8a274664d2dbe552a372))
* learn screenshot merchants and directions from corrections per finance source ([dc5f3bc](https://github.com/Kirbyyy81/idea-dump/commit/dc5f3bca3c814f7cca789d0786fd2e3c88cef969))
* queue Finance screenshot batches in order and show progress for each batch ([44c9757](https://github.com/Kirbyyy81/idea-dump/commit/44c975789a822bdfed5fd6000904e20a6d9adc4d))


### Bug Fixes

* align Finance learning and FIFO migrations with hosted Supabase versions ([506a4dd](https://github.com/Kirbyyy81/idea-dump/commit/506a4dd4ae346eb44bdf3aed15cb569ef8717a92))
* **barcode:** enlarge delete button ([90f89e6](https://github.com/Kirbyyy81/idea-dump/commit/90f89e6bdb59a7b7d2b202e0c2017b697672f0f0))
* categorize internal transfers and pair matching screenshots with saved rules ([13d252e](https://github.com/Kirbyyy81/idea-dump/commit/13d252e6bb4cc0eb89ddbbd46463b33208b320c6))
* **companion:** link installed apps to finance ([31785a2](https://github.com/Kirbyyy81/idea-dump/commit/31785a281bdc9f258a96fbf3a0577f5812203676))
* **deps:** patch semver and vite ([3894b77](https://github.com/Kirbyyy81/idea-dump/commit/3894b77aa17c7bd75d88eaa9358cee3e151add2a))
* **docs:** introduce IdeaDump to newcomers ([db08528](https://github.com/Kirbyyy81/idea-dump/commit/db085282b8083acb8eb389514861404395769bb7))
* **docs:** liven up README ([3dd579b](https://github.com/Kirbyyy81/idea-dump/commit/3dd579bb28ce93650ca337e22cff62dcadadbca6))
* **finance:** recognize Ryt group settlements ([18f4f4f](https://github.com/Kirbyyy81/idea-dump/commit/18f4f4fc5c2ea2cfedd0367cce998c181f846f76))
* **inventory:** group purchases by date ([3b2ea0c](https://github.com/Kirbyyy81/idea-dump/commit/3b2ea0cb3bcc573257b3efa0b5e14130985370c9))
* **inventory:** make purchases easier to find ([44e790d](https://github.com/Kirbyyy81/idea-dump/commit/44e790d2eaed6cc231decf1bb071c2fa06b706ef))
* **inventory:** open dedicated entry pages ([f575367](https://github.com/Kirbyyy81/idea-dump/commit/f57536770524395c8ff23fae46381813952106a7))
* **log-viewer:** add JSON to TXT ([023622f](https://github.com/Kirbyyy81/idea-dump/commit/023622f681638a25fb36543ba541cc8578738130))
* **supabase:** align companion migration version ([9c369b7](https://github.com/Kirbyyy81/idea-dump/commit/9c369b7fab1a1e840599dd6e2ed6693139dfe247))

## [0.21.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.21.1...idea-dump-v0.21.2) (2026-12-07)


### Bug Fixes

* **ci:** classify sonar sources and tests ([a467618](https://github.com/Kirbyyy81/idea-dump/commit/a4676188c89004e72d8ece92d1d4a2dc856e3bb3))
* **ci:** exclude test harnesses from coverage ([9025b3c](https://github.com/Kirbyyy81/idea-dump/commit/9025b3c1c40ab6d2ed7e85cdbd2f740d1283bf77))
* **ci:** remove vulnerable glob dependency ([31086c4](https://github.com/Kirbyyy81/idea-dump/commit/31086c4b3f079552df806ee626b5f5d4612937f0))
* **deps:** update dompurify ([e2cdaec](https://github.com/Kirbyyy81/idea-dump/commit/e2cdaec013342ca9abcde6309d13b995d9ab9049))
* **finance:** cover form and receipt checks ([00d7692](https://github.com/Kirbyyy81/idea-dump/commit/00d769228d3eadeaa230b41575e729ab11e67a02))
* **finance:** distinguish rail fare references ([252115f](https://github.com/Kirbyyy81/idea-dump/commit/252115fb900f00cd03540e3e9daeb649470e9dab))
* **finance:** let users delete budgets ([d7a964b](https://github.com/Kirbyyy81/idea-dump/commit/d7a964b70db30b07f2e91057308bd5138e414b59))
* **finance:** raise split limit to ten ([1566d71](https://github.com/Kirbyyy81/idea-dump/commit/1566d713bd3a93a6ea6936d6e1737c8bf64a8df7))
* **finance:** save transaction edits on enter ([698cf34](https://github.com/Kirbyyy81/idea-dump/commit/698cf342dfebaa63564b367f1bc2e4fb663ec074))
* **finance:** show archived budget spending ([e7d8468](https://github.com/Kirbyyy81/idea-dump/commit/e7d846866e40375f73fe4235d1ab4ff225fec848))
* **finance:** submit forms on enter ([873cbad](https://github.com/Kirbyyy81/idea-dump/commit/873cbad7781fe6568d58650712bbf2c3de87ab9f))
* **supabase:** align budget migration versions ([edf05ed](https://github.com/Kirbyyy81/idea-dump/commit/edf05ed8ca921196a4b31fb8aeb951db84d1f3ee))

## [0.21.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.21.0...idea-dump-v0.21.1) (2026-11-29)


### Bug Fixes

* align inventory migration version ([b08a21e](https://github.com/Kirbyyy81/idea-dump/commit/b08a21e3957836d26e05fdf587392b040485d4bb))
* improve inventory purchase receipts ([a51c099](https://github.com/Kirbyyy81/idea-dump/commit/a51c099603a009b1cfff736126737d497d3dfd85))
* label controls and handle promises ([2c31186](https://github.com/Kirbyyy81/idea-dump/commit/2c311861f229e639ef7c75f2deb1f5fd123b9c67))
* make finance ordering explicit ([4233da4](https://github.com/Kirbyyy81/idea-dump/commit/4233da4ec43a3199794a9ed803ba31c96612d661))
* match tag dropdown styling ([894c5b7](https://github.com/Kirbyyy81/idea-dump/commit/894c5b71667b5873975e0b9eb47d23909cdd1dca))
* navigate tags by typing ([b75a812](https://github.com/Kirbyyy81/idea-dump/commit/b75a8121f1ec26f27e8ce12435654937e404e0e1))
* resolve inventory merge conflicts ([229bc77](https://github.com/Kirbyyy81/idea-dump/commit/229bc77057942aec43feedb71958636e36d44b7c))
* share dropdown design ([01deb86](https://github.com/Kirbyyy81/idea-dump/commit/01deb869cf2befdb3566f7c207381a6b13044feb))
* show budget total ([b1d3901](https://github.com/Kirbyyy81/idea-dump/commit/b1d3901ba47afa80a5bf42bc508dcb69857f4a31))
* simplify finance rules navigation ([9c7a1cb](https://github.com/Kirbyyy81/idea-dump/commit/9c7a1cbfe09e497e8f95a95cae26360cafef86c4))
* simplify parsers and helpers ([927f49f](https://github.com/Kirbyyy81/idea-dump/commit/927f49f04f83fcd73d858a53a43f8b8741aa47c0))
* simplify purchase history rows ([b0f40db](https://github.com/Kirbyyy81/idea-dump/commit/b0f40db23e8e840d34137fe94fa73097ca83783e))
* simplify purchase history rows ([12da446](https://github.com/Kirbyyy81/idea-dump/commit/12da44647fb3d74abeea765e439b00df5f1fcd6c))
* simplify tag dropdown ([cd84178](https://github.com/Kirbyyy81/idea-dump/commit/cd84178a55bbb181cd5454e74ce9ed1a918d80f8))
* validate share message origins ([bcdcb27](https://github.com/Kirbyyy81/idea-dump/commit/bcdcb275ffa38b7bbadb4bd24fab72b6bfad22df))
* verify build dependencies ([ea87c3e](https://github.com/Kirbyyy81/idea-dump/commit/ea87c3ec7cba7d85e59e10675b1b75708d014f2f))

## [0.21.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.20.1...idea-dump-v0.21.0) (2026-11-24)


### Features

* group budget filters ([6974122](https://github.com/Kirbyyy81/idea-dump/commit/6974122f2c0ec7d122a9bef03212a9ff759543ba))
* split finance transactions ([3eeddb8](https://github.com/Kirbyyy81/idea-dump/commit/3eeddb8d8d64376b4d7d54f3512740ccfc0f3b2d))


### Bug Fixes

* add SonarQube scanning ([0caed9b](https://github.com/Kirbyyy81/idea-dump/commit/0caed9bfda070122b7e2a113645f36bfddee2290))
* align remaining date fields ([5f9b296](https://github.com/Kirbyyy81/idea-dump/commit/5f9b29641175ba4042607665044ac4eb789054b2))
* display kinoeye label upright ([42f34b2](https://github.com/Kirbyyy81/idea-dump/commit/42f34b20497f3ee53c4f853c97029cf14fddc459))
* display street candy upright ([7725694](https://github.com/Kirbyyy81/idea-dump/commit/772569402e21e4d441f9326add6baa74d0cd116b))
* edit notification formats ([f3ea5e0](https://github.com/Kirbyyy81/idea-dump/commit/f3ea5e0e8e2cda9965135f22a854673dd7c9d8a3))
* exclude tagged budget entries ([b50a6d8](https://github.com/Kirbyyy81/idea-dump/commit/b50a6d8685d702cd8cce2fd1c97f30bac2d2faab))
* ignore card approval prompts ([f1a4cac](https://github.com/Kirbyyy81/idea-dump/commit/f1a4cac7efe97397836fc54c93d439cc4cefdde8))
* label the processing lab name input ([895f750](https://github.com/Kirbyyy81/idea-dump/commit/895f750a1f3c874b0a7ab4237ccb5a1a44faa1a7))
* link internal transfers ([d8c99bd](https://github.com/Kirbyyy81/idea-dump/commit/d8c99bd76ff7be72e41e9ecf53dfd3392abd838f))
* move transfer linking to editor ([758b3f9](https://github.com/Kirbyyy81/idea-dump/commit/758b3f9ffd06a3aeb09917b0ae9852fa46befdec))
* patch next.js security vulnerabilities ([dd8a189](https://github.com/Kirbyyy81/idea-dump/commit/dd8a189bb9e8519221ee0fe8c45db3610def29b9))
* recover missed image shares ([cec32a9](https://github.com/Kirbyyy81/idea-dump/commit/cec32a92008ff3b2f8bc21011df99b0e637a5832))
* remove label artwork sources ([3e0f277](https://github.com/Kirbyyy81/idea-dump/commit/3e0f277c86fd40c863e93416a69c1f5d8d28f5c7))
* save notification ignore rules ([cc2ae60](https://github.com/Kirbyyy81/idea-dump/commit/cc2ae6000a3cb56725ae3c225d53a19c8697b2b2))
* simplify document reader header ([61a6f50](https://github.com/Kirbyyy81/idea-dump/commit/61a6f504ce0cac10154cec427039c65514a4b110))
* sort documentation newest first ([573da1f](https://github.com/Kirbyyy81/idea-dump/commit/573da1f8405d2212ac403f7c38ee1467b578fd26))
* standardize transaction dates ([e05e9f7](https://github.com/Kirbyyy81/idea-dump/commit/e05e9f73c6a993a38a29802d383894d4b164dfde))
* use authentic film artwork ([5e4b62a](https://github.com/Kirbyyy81/idea-dump/commit/5e4b62a8a71983b552728b74aa00294e8e527fcd))
* use lucid and yue packaging ([93d563b](https://github.com/Kirbyyy81/idea-dump/commit/93d563b5774c63c835ca2804ebb12848341542a7))

## [0.20.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.20.0...idea-dump-v0.20.1) (2026-11-17)


### Bug Fixes

* add labels for Kinoeye, Psychedelic, Edo Ukiyoe and Piccolo ([e4fee1b](https://github.com/Kirbyyy81/idea-dump/commit/e4fee1b5859a5984e3896d7349dc77ebe6dfc4de))
* add standalone inventory bundle price checker ([23e985d](https://github.com/Kirbyyy81/idea-dump/commit/23e985d2d5ff3b745a30519127ee5137492ea86f))
* hide foreign amounts in transaction rows ([3011887](https://github.com/Kirbyyy81/idea-dump/commit/30118870c1692c19741448afe78b0ff567c92e85))
* keep budget tags selectable ([26b2ef7](https://github.com/Kirbyyy81/idea-dump/commit/26b2ef7f5cd6d26f4674a5d569f0de667ce2fb02))
* link product details to filtered inventory histories ([e6de57b](https://github.com/Kirbyyy81/idea-dump/commit/e6de57bd47271513d13e4af87e2d9d99cd952da2))
* preserve selected inventory price references ([7080a3d](https://github.com/Kirbyyy81/idea-dump/commit/7080a3d2ab325779e1ca919476b363a11468ad3c))
* show stock duration as numeric approximate days ([f809b88](https://github.com/Kirbyyy81/idea-dump/commit/f809b886dbd88214619c28f972de77b139bf0a72))

## [0.20.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.19.0...idea-dump-v0.20.0) (2026-11-13)


### Features

* track foreign transaction amounts ([fbd9507](https://github.com/Kirbyyy81/idea-dump/commit/fbd9507156d3c44b69be0c8b38c81a85c8c46626))


### Bug Fixes

* align budget fixture dates ([fe83ee8](https://github.com/Kirbyyy81/idea-dump/commit/fe83ee830e5467a3d37f21fc98ece39330d32385))
* fill film canister artwork ([4997f53](https://github.com/Kirbyyy81/idea-dump/commit/4997f53965118ec483b27932bd9f6acd46ebb8c6))
* parse Ryt notification headings ([be0f26e](https://github.com/Kirbyyy81/idea-dump/commit/be0f26ec1d3f219e0ea6b229b3d8b024fa52cdaf))
* retry the finance review queue ([9a42f99](https://github.com/Kirbyyy81/idea-dump/commit/9a42f995d650ce63ceeb72a293d38def4d276355))

## [0.19.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.7...idea-dump-v0.19.0) (2026-11-02)


### Features

* expose inventory taxonomy in the read payload ([905952f](https://github.com/Kirbyyy81/idea-dump/commit/905952f9132278a1973d825ea453c848a44d128c))
* inventory category picker with inline creation ([1980c7b](https://github.com/Kirbyyy81/idea-dump/commit/1980c7b24432f72a84c9ae258d9ba0cd9b7d07ad))
* shared inventory category and subcategory dimensions ([5f1bfab](https://github.com/Kirbyyy81/idea-dump/commit/5f1bfab625ffd043005e25e4be9b44ef83cc47d4))
* shelf card layout with table toggle and brand column ([d1cf678](https://github.com/Kirbyyy81/idea-dump/commit/d1cf678265b4549e9bad022e6cc4730d37d9f8ca))


### Bug Fixes

* resolve minimatch audit failures ([e3156e9](https://github.com/Kirbyyy81/idea-dump/commit/e3156e918adf1e8bce13983804dd63da3f52e901))

## [0.18.7](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.6...idea-dump-v0.18.7) (2026-11-01)


### Bug Fixes

* allow inventory product deletion ([29134a2](https://github.com/Kirbyyy81/idea-dump/commit/29134a2e58cc80e9371a4e69ae0109a8911915bc))
* map yes shop content data to observed endpoints ([544f478](https://github.com/Kirbyyy81/idea-dump/commit/544f478bd9b9c7ac2051a5826aebfb13e352a6d6))
* rotate film canister labels ([e7552a7](https://github.com/Kirbyyy81/idea-dump/commit/e7552a7940cc35acc76138d518b69c3e0296b2fb))

## [0.18.6](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.5...idea-dump-v0.18.6) (2026-10-28)


### Bug Fixes

* refine Finance tags and budgets ([d1b477c](https://github.com/Kirbyyy81/idea-dump/commit/d1b477cbd5b9550e99264029fa8bb393249de74b))

## [0.18.5](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.4...idea-dump-v0.18.5) (2026-10-26)


### Bug Fixes

* add finance transaction tags ([308befa](https://github.com/Kirbyyy81/idea-dump/commit/308befaa8218d1d2e86db0498bb0508213d2dfde))
* patch audited dependencies ([356891b](https://github.com/Kirbyyy81/idea-dump/commit/356891b866aaa3f80e06786cfb9852901d912dba))

## [0.18.4](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.3...idea-dump-v0.18.4) (2026-10-22)


### Bug Fixes

* patch ci audit dependencies ([ea75e61](https://github.com/Kirbyyy81/idea-dump/commit/ea75e6163bfdadad4c422250de9bbdc42396bb0f))

## [0.18.3](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.2...idea-dump-v0.18.3) (2026-10-19)


### Bug Fixes

* align finance migration history ([35954e4](https://github.com/Kirbyyy81/idea-dump/commit/35954e46715fcda70424819f7d7609587dfc0a96))
* learn finance categories ([a0e4d39](https://github.com/Kirbyyy81/idea-dump/commit/a0e4d3940d4fc398130e4d10cdd2fbf60b0f8998))
* refresh repository readme ([e39a165](https://github.com/Kirbyyy81/idea-dump/commit/e39a16502cf5cc6c7986b4602e5c478779778e27))
* restore automatic log parsing ([cc167c8](https://github.com/Kirbyyy81/idea-dump/commit/cc167c8c06e06d1946d5adbf067e2e04ce424704))
* widen recent barcode rows and reveal delete on hover ([23e10b7](https://github.com/Kirbyyy81/idea-dump/commit/23e10b7bb22c8b5d38c2392d2b5c52339f518bcc))

## [0.18.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.1...idea-dump-v0.18.2) (2026-10-15)


### Bug Fixes

* delete individual recent barcodes ([fbbba85](https://github.com/Kirbyyy81/idea-dump/commit/fbbba859cf5afb86e18659c40a1b80fc15e87766))
* improve log inspection controls ([8c920ad](https://github.com/Kirbyyy81/idea-dump/commit/8c920ada2de23b8d7a5a11def92c5e4ad8aa098b))
* patch vulnerable dependencies ([8ee5da9](https://github.com/Kirbyyy81/idea-dump/commit/8ee5da96b18e5f61b5534bcec51d853c08fe79cc))
* preserve log payload details ([405a309](https://github.com/Kirbyyy81/idea-dump/commit/405a30988a00cd7021162e25cbdce92e6ff9daf4))

## [0.18.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.18.0...idea-dump-v0.18.1) (2026-10-14)


### Bug Fixes

* accept alphanumeric barcode values ([dae0c4e](https://github.com/Kirbyyy81/idea-dump/commit/dae0c4ecd15e823bdb9fb28c8f8a80b3178b88e6))
* combine film and camera cupboards ([b2599e2](https://github.com/Kirbyyy81/idea-dump/commit/b2599e2c4d01b141c48a79995f9afa48f6cff359))
* compact film shelf until roll details expand ([f28120a](https://github.com/Kirbyyy81/idea-dump/commit/f28120a3f442fe99fb3e16896c531f68fd8fb9e3))
* consolidate inventory purchases ([47f8f54](https://github.com/Kirbyyy81/idea-dump/commit/47f8f54e719186388613eaf9ea53ea3cc202105d))
* expand embedded JSON strings ([ab4eed7](https://github.com/Kirbyyy81/idea-dump/commit/ab4eed7a548e032b1c9530bac818b1a9ce82452c))
* keep film cupboard rows stable during expansion ([08c0d76](https://github.com/Kirbyyy81/idea-dump/commit/08c0d76e0f8c9df64a9133d1b90cfd6502a8bdfd))
* move add roll action onto film shelf ([354b952](https://github.com/Kirbyyy81/idea-dump/commit/354b95292af3d63bf797fbd03feae7b8b9b2a0e3))
* populate film frames from Drive sync ([33c7aa3](https://github.com/Kirbyyy81/idea-dump/commit/33c7aa3a42321542bc2e4993f840f840270c54c3))
* remove cameras from film submenu ([6fae5cc](https://github.com/Kirbyyy81/idea-dump/commit/6fae5cc336e4eea3c645fbab5a3c3d2b2f57e65d))
* remove contact sheet heading ([b1be82c](https://github.com/Kirbyyy81/idea-dump/commit/b1be82c3dd032cdd8c7538e4ad8d825a7f93de66))
* remove inventory adjustments ([a594289](https://github.com/Kirbyyy81/idea-dump/commit/a5942898550bcfa2fd505acc98c4b0b0480bf262))
* remove inventory request history ([5e1324d](https://github.com/Kirbyyy81/idea-dump/commit/5e1324de6d42d6b08a0025b5255b6203db968142))
* remove legacy finance tables ([8c5a11b](https://github.com/Kirbyyy81/idea-dump/commit/8c5a11b46b745dc9f5d0b11397ed0d9d435986ea))
* remove notification review history ([ca89767](https://github.com/Kirbyyy81/idea-dump/commit/ca89767421c7b5b9a704168eb1bedb566bf04206))
* remove redundant contact sheet drive link ([7afb48c](https://github.com/Kirbyyy81/idea-dump/commit/7afb48c6182b280124a8378d619f5d2c875311d0))
* simplify log viewer navigation ([3cc3aa7](https://github.com/Kirbyyy81/idea-dump/commit/3cc3aa7ce1dd692b1f62b1aaf7603466aba382c1))
* slim film responses and load private thumbnails ([c3dbe98](https://github.com/Kirbyyy81/idea-dump/commit/c3dbe983dc4f84a55fe7e651787b8bcb5a48a82b))
* soften expanded film strip shadow ([78083f0](https://github.com/Kirbyyy81/idea-dump/commit/78083f0a21cc9582b3e4e35d7a2766cb588a0dba))
* stop OCR conflict retries ([231c7cc](https://github.com/Kirbyyy81/idea-dump/commit/231c7ccd6d1a5d4e15c3687336f238c1515ae221))
* update film favorites without reloading the roll ([8101623](https://github.com/Kirbyyy81/idea-dump/commit/81016233a66afc90cfab653ea71ac6e9a0edbaa3))

## [0.18.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.17.0...idea-dump-v0.18.0) (2026-10-06)


### Features

* add product subcategories ([53d1726](https://github.com/Kirbyyy81/idea-dump/commit/53d172625f08cae85841d904df77fcaa238ef319))
* calculate stock coverage and prices ([3640f07](https://github.com/Kirbyyy81/idea-dump/commit/3640f07cf1a7966af427f1a6309775daf69d9911))
* compare prospective purchase prices ([aa8ba69](https://github.com/Kirbyyy81/idea-dump/commit/aa8ba6960d6ad55eee9db4a69df4cdb012cee86f))
* link purchases to Finance expenses ([800be92](https://github.com/Kirbyyy81/idea-dump/commit/800be92ced821bb930c795b272f28f6570d1abbb))
* manage product sizes and shelf ([26d65e9](https://github.com/Kirbyyy81/idea-dump/commit/26d65e9a34e4825fe4c2f4b65a7b4d78ba1d5554))
* navigate Inventory submodules ([d345eeb](https://github.com/Kirbyyy81/idea-dump/commit/d345eeb027b75784ea2d9c215eb6da1dd76a58df))
* persist stock receipts and consumption ([b8f12cc](https://github.com/Kirbyyy81/idea-dump/commit/b8f12cc41c5ab576360f268e22059a04d8027dd7))
* receive purchases through stock cart ([9944d3a](https://github.com/Kirbyyy81/idea-dump/commit/9944d3aff58001c16cf8817a3c641366c4cba18e))
* record usage and stock adjustments ([4459485](https://github.com/Kirbyyy81/idea-dump/commit/44594853863c08221be904fe8bf3232200e7bbc4))


### Bug Fixes

* align mobile inventory header ([32bf6db](https://github.com/Kirbyyy81/idea-dump/commit/32bf6db00af85815f28a9619dd88edca668fb1c9))
* combine stock price controls ([3993bb1](https://github.com/Kirbyyy81/idea-dump/commit/3993bb161432cb1dadc99d4683cc2059ee098da9))
* display inventory stock table ([378b9c0](https://github.com/Kirbyyy81/idea-dump/commit/378b9c0429d00a208075cfe4c7ea821819eb4cae))
* edit inventory purchases ([84ddb42](https://github.com/Kirbyyy81/idea-dump/commit/84ddb42d36beedfb7c69d4cdb8b7bf7f4a3d3222))
* enter subcategories inline ([42e1947](https://github.com/Kirbyyy81/idea-dump/commit/42e1947d64af27a7042e8cbfb1dc6c61bf960a27))
* hide purchase actions ([7d9962c](https://github.com/Kirbyyy81/idea-dump/commit/7d9962cbea560e0575079d8e763792490bf6ce13))
* overlap budget excess fill ([07abcb7](https://github.com/Kirbyyy81/idea-dump/commit/07abcb7c8dd728317b4036848472156768e8bca9))
* patch vulnerable dependency chains ([ea57f56](https://github.com/Kirbyyy81/idea-dump/commit/ea57f56cd41d9ba949674742b3365e11fc478c8a))
* preserve follow-up commit history ([b5de94e](https://github.com/Kirbyyy81/idea-dump/commit/b5de94efaf6ab09b323d9cc442a4bcd8627ef78f))
* remove duplicate module destinations ([20efa02](https://github.com/Kirbyyy81/idea-dump/commit/20efa02ddb3446d2c1b68105d6e2ebe3a06be78e))
* remove inventory refresh row ([cc3edf5](https://github.com/Kirbyyy81/idea-dump/commit/cc3edf5010232d7ac5b7071b21e5d62556a442e6))
* restore notification pattern types ([f8510dd](https://github.com/Kirbyyy81/idea-dump/commit/f8510ddb2ae1c6edb959b2943d23d942f85f8428))
* review linked expense prices ([513c868](https://github.com/Kirbyyy81/idea-dump/commit/513c86827d4d8977d5d1268b287206959aa7d59c))
* simplify inventory field labels ([086a11d](https://github.com/Kirbyyy81/idea-dump/commit/086a11ddf8e8f4de1ad29fac0874031e2cf2c92d))
* toast inventory confirmations ([6aefe59](https://github.com/Kirbyyy81/idea-dump/commit/6aefe59dbde75cd134e35ec501fc6cbedca997ce))
* toast inventory errors ([6735329](https://github.com/Kirbyyy81/idea-dump/commit/6735329b5d64df7bf4e9b7628a6e5a4e4755e526))
* use chart for usage history ([fb70f56](https://github.com/Kirbyyy81/idea-dump/commit/fb70f562f24ac159e097e0cab7bfde72ab0da736))

## [0.17.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.16.2...idea-dump-v0.17.0) (2026-10-02)


### Features

* add barcode generator ([ebf9829](https://github.com/Kirbyyy81/idea-dump/commit/ebf9829d07c152f92baeaa683ab25323f66bda15))
* add complete notifications directly ([70f0aa9](https://github.com/Kirbyyy81/idea-dump/commit/70f0aa94dda8f22875fc424fae6a6fa9bebc053c))
* auto-confirm complete notifications ([16290d4](https://github.com/Kirbyyy81/idea-dump/commit/16290d44ab455ff9bd2ebe384d6c134001982e56))
* copy and fold json ([ee25abe](https://github.com/Kirbyyy81/idea-dump/commit/ee25abe94bd332b76a50ac700a287f5f1136187a))
* group logged table batches ([60f0efa](https://github.com/Kirbyyy81/idea-dump/commit/60f0efa8cbdc79ce01376d87f050e3c144e33653))
* learn notification formats ([1131c56](https://github.com/Kirbyyy81/idea-dump/commit/1131c56e9f1df93d1dca6374db833567ff48dc91))
* link transaction evidence ([0218c49](https://github.com/Kirbyyy81/idea-dump/commit/0218c4931bbf53cf2766a8cd4c436ab13b79790a))
* manage notification patterns ([8179f44](https://github.com/Kirbyyy81/idea-dump/commit/8179f44e76adb671dc0b685c356d27fb168b9fe6))
* match notification payees ([d77ef43](https://github.com/Kirbyyy81/idea-dump/commit/d77ef435ab135767c67a6d1a3c0dc4d281411115))
* parse merchant payments ([2516760](https://github.com/Kirbyyy81/idea-dump/commit/25167607d43636b2e216c52a6583918aa51af1c8))
* return to log input ([ff8593e](https://github.com/Kirbyyy81/idea-dump/commit/ff8593e92e92678ffe89d45d9f39e62427e1f5df))
* review linked details ([9e363af](https://github.com/Kirbyyy81/idea-dump/commit/9e363af3640b27b1eea1be45dcc21eea919fab3b))
* store notification extraction rules ([691a788](https://github.com/Kirbyyy81/idea-dump/commit/691a788747fcd5cde79c9e8b539e174f3b8f0546))


### Bug Fixes

* connect android auto browsers ([32dbcd6](https://github.com/Kirbyyy81/idea-dump/commit/32dbcd6d822af4deca9100f662c5abbee49dbad4))
* expand log payload display ([43869cf](https://github.com/Kirbyyy81/idea-dump/commit/43869cf54298d8cbe48f1c948c6b7471ff3cbb4d))
* isolate notification pattern overrides ([d8769eb](https://github.com/Kirbyyy81/idea-dump/commit/d8769ebbe2d57c1de6e31ff4a73121db342b2cec))
* match dashboard budget month ([856ba7a](https://github.com/Kirbyyy81/idea-dump/commit/856ba7ad4444cde770eb0ed5ff6f4c6f8990fa0e))
* normalize finance notifications ([f923fc8](https://github.com/Kirbyyy81/idea-dump/commit/f923fc8d3ca723934cd86bb3e02124082ee237a7))
* normalize yes shop logs ([615c0bd](https://github.com/Kirbyyy81/idea-dump/commit/615c0bd4603ffb89425505308cec232a851e7020))
* query historical budget cycles ([801cf57](https://github.com/Kirbyyy81/idea-dump/commit/801cf57453abad2bde689b0cd2f36cad04ad578b))
* separate log source parsing ([9ed84fe](https://github.com/Kirbyyy81/idea-dump/commit/9ed84fe9d7c126cc33960ae68be610ea3fb5ba7f))
* use json copy icon ([042ab0f](https://github.com/Kirbyyy81/idea-dump/commit/042ab0f87f22e329c39df0662decd6df745e36c3))

## [0.16.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.16.1...idea-dump-v0.16.2) (2026-09-29)


### Bug Fixes

* abstain without screenshot dates ([9097ca3](https://github.com/Kirbyyy81/idea-dump/commit/9097ca34b582d844d84cd997dc029277ceb37852))

## [0.16.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.16.0...idea-dump-v0.16.1) (2026-09-28)


### Bug Fixes

* compact dashboard transaction rows ([5fd8aa5](https://github.com/Kirbyyy81/idea-dump/commit/5fd8aa5497bdcea4e82608c669612550af3287a8))
* filter transactions by day ([e6a01d1](https://github.com/Kirbyyy81/idea-dump/commit/e6a01d1dacacd558d6b59ef15fe999ba2712218f))
* prioritize table of contents ([61ae612](https://github.com/Kirbyyy81/idea-dump/commit/61ae6124ff2375901e8495d86602997b7824b113))
* remove calendar legend ([3f9c231](https://github.com/Kirbyyy81/idea-dump/commit/3f9c2316fc0cb3c0477df650beb72322534b6078))
* support batch screenshot upload ([244e01e](https://github.com/Kirbyyy81/idea-dump/commit/244e01e6001bfab62d9645acf18c328fd8d3a867))

## [0.16.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.15.3...idea-dump-v0.16.0) (2026-09-24)


### Features

* add Notion document viewer ([e54d214](https://github.com/Kirbyyy81/idea-dump/commit/e54d2143c22c8ecb402786e0ad0248844f86652f))
* show budget overflow ([04c85aa](https://github.com/Kirbyyy81/idea-dump/commit/04c85aa02f367f7e1dfa87b7e10d55b0d69853b4))


### Bug Fixes

* align documentation search ([70a2bd6](https://github.com/Kirbyyy81/idea-dump/commit/70a2bd66bc1b6272196e126366be4f2c9b87e078))
* animate budget bars ([619d77c](https://github.com/Kirbyyy81/idea-dump/commit/619d77c94378503bb919720a3199e93df0ff2523))
* changes ([2210f30](https://github.com/Kirbyyy81/idea-dump/commit/2210f30d60ce19ce638190f5145fa1f8622aa728))
* clarify batch progress ([158de62](https://github.com/Kirbyyy81/idea-dump/commit/158de625281dca3ec9505d40597bfd3290750dd9))
* hide documentation projects ([857c9db](https://github.com/Kirbyyy81/idea-dump/commit/857c9db145cf64ab0cc01377f3fb9bb919e912bb))
* load database module catalog ([e9b871b](https://github.com/Kirbyyy81/idea-dump/commit/e9b871baf97cc23b48aad12ab8d6cbde172e4091))
* load database module catalog ([ce6e99c](https://github.com/Kirbyyy81/idea-dump/commit/ce6e99c5e4a6053b6ab86a73712122c725e0b489))
* pad transaction toggle ([3f4ef6c](https://github.com/Kirbyyy81/idea-dump/commit/3f4ef6c773647879d5f3dbfbbf692b7778853382))
* show daily activity calendar ([85234cd](https://github.com/Kirbyyy81/idea-dump/commit/85234cd189e54a4ffa934eac470a7c3d123bb08c))
* simplify spending heading ([0010b67](https://github.com/Kirbyyy81/idea-dump/commit/0010b67c53dbae7e03382737655e4b472dc959f5))
* simplify transaction heading ([970e62d](https://github.com/Kirbyyy81/idea-dump/commit/970e62d6eb6b39502bee26595da7df506fa66009))
* unify finance transaction rows ([15d27ba](https://github.com/Kirbyyy81/idea-dump/commit/15d27bacca95afcac69dfd9173c9da12e03f4b71))
* unify screenshot processing popup ([03f4956](https://github.com/Kirbyyy81/idea-dump/commit/03f4956783561a685b939956b827321c83abde27))

## [0.15.3](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.15.2...idea-dump-v0.15.3) (2026-09-21)


### Bug Fixes

* accept generic image labels in shared receipts ([2f11210](https://github.com/Kirbyyy81/idea-dump/commit/2f11210654969e2960a3cdf29cadb55736f8fd6c))
* deduct category income from dashboard spending ([dc5ec8a](https://github.com/Kirbyyy81/idea-dump/commit/dc5ec8a6931f794ad057122c102cd97ba46fbdc8))

## [0.15.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.15.1...idea-dump-v0.15.2) (2026-09-17)


### Bug Fixes

* remove budget status badges ([c269901](https://github.com/Kirbyyy81/idea-dump/commit/c269901cdcfc7f5543ba3e0f48456e8a22bd8ed9))
* show budget detail skeleton ([514c36b](https://github.com/Kirbyyy81/idea-dump/commit/514c36b7ee935e471419f0e6b9a95703c4423676))

## [0.15.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.15.0...idea-dump-v0.15.1) (2026-09-15)


### Bug Fixes

* record budget migration ([23ab048](https://github.com/Kirbyyy81/idea-dump/commit/23ab048ff0c0321dca7199bbdc90ac0e24f5030b))
* record budget schema deployment ([c66de88](https://github.com/Kirbyyy81/idea-dump/commit/c66de88f10b46de05ef13b433786ffe5de1dfc51))
* simplify budget storage ([dd73c2c](https://github.com/Kirbyyy81/idea-dump/commit/dd73c2c5ae8074188d3c7e9af09cef643458bca1))
* simplify budget tables ([20d0d93](https://github.com/Kirbyyy81/idea-dump/commit/20d0d933c8d0cfa97b3ef1fe69ef5a6b8faaa6f8))
* simplify cycle history ([62081e4](https://github.com/Kirbyyy81/idea-dump/commit/62081e4e85f0a002dcd92149a72d694d736460fa))
* use current budget settings ([2b66ba9](https://github.com/Kirbyyy81/idea-dump/commit/2b66ba91f1f47282408cff0e5681a58ffd25738f))

## [0.15.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.14.3...idea-dump-v0.15.0) (2026-09-15)


### Features

* add budget lifecycle ([84b11d2](https://github.com/Kirbyyy81/idea-dump/commit/84b11d2f17ce839aa363ce674797de11cbc7d70f))
* add budgeting interface ([3ead909](https://github.com/Kirbyyy81/idea-dump/commit/3ead909ce338ef0d52ad1f6c05f61400d0795c68))
* simplify budget setup ([fcd3a06](https://github.com/Kirbyyy81/idea-dump/commit/fcd3a0641853dd940a5ee19f8cd80b0d33085897))


### Bug Fixes

* align mobile budget header ([f5052c2](https://github.com/Kirbyyy81/idea-dump/commit/f5052c25228538b783f15fa40ed59bf3dc0bf326))
* clarify budget cycle labels ([f3ef9ab](https://github.com/Kirbyyy81/idea-dump/commit/f3ef9abf6ffc34aadc32b8a7402726fa3bf5bb0c))
* collapse budget transactions ([4db6b77](https://github.com/Kirbyyy81/idea-dump/commit/4db6b77b38d9121fc6a5209e1f6329999db416ae))
* group budget actions ([122b274](https://github.com/Kirbyyy81/idea-dump/commit/122b274a09c5a0744b9ac3dc1cd55a6cf773b40b))
* load budget details on demand ([a243beb](https://github.com/Kirbyyy81/idea-dump/commit/a243beb89a6b2152ddd290b3de1b3b0ff54b48bb))
* make budget tabs responsive ([f48fb23](https://github.com/Kirbyyy81/idea-dump/commit/f48fb237d5fb3802f06c42cf7238deb9133f6dac))
* merge main while preserving receipt format learning ([a2bb5e4](https://github.com/Kirbyyy81/idea-dump/commit/a2bb5e4a84b1a92316ee8f31113eed3356ec59f6))
* reorder finance sidebar ([0b62e3b](https://github.com/Kirbyyy81/idea-dump/commit/0b62e3b9baeb830e172661e89f229b05974a41fa))
* simplify budget progress ([2cad8b0](https://github.com/Kirbyyy81/idea-dump/commit/2cad8b0f79ec229b062ddf04e0e28fd2cf16f030))
* sync remote OCR branch ([1fa0e20](https://github.com/Kirbyyy81/idea-dump/commit/1fa0e20a1582a3b7d8bcba3c73f43ea7a164331e))
* tabulate budget configuration ([1a07d16](https://github.com/Kirbyyy81/idea-dump/commit/1a07d16d036276871926edb89e32d17c3d771dc3))
* toast budget confirmations ([3a8ff4d](https://github.com/Kirbyyy81/idea-dump/commit/3a8ff4d7dad4e356651fb32936a7b7bc81af753a))

## [0.14.3](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.14.2...idea-dump-v0.14.3) (2026-09-14)


### Bug Fixes

* compact shadow rule rows ([c4bd9ea](https://github.com/Kirbyyy81/idea-dump/commit/c4bd9ea623f62ffab062aeb48bfa74b5e0445fb7))
* remove recent outcomes section ([0d0c5f4](https://github.com/Kirbyyy81/idea-dump/commit/0d0c5f4e63fcdbc79e6a4225434c2cd18bc9fd91))
* show shadow learning rules ([41615c7](https://github.com/Kirbyyy81/idea-dump/commit/41615c754e395a3732254b7c336aacc778e4ee99))
* trim shadow rule copy ([73ec284](https://github.com/Kirbyyy81/idea-dump/commit/73ec284a563446b4c32e46f5a63c7b10bce02c50))

## [0.14.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.14.1...idea-dump-v0.14.2) (2026-09-14)


### Bug Fixes

* patch vulnerable dependencies ([055e207](https://github.com/Kirbyyy81/idea-dump/commit/055e20771279f6a629674d0e5cb1bf04bc591cd2))

## [0.14.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.14.0...idea-dump-v0.14.1) (2026-09-08)


### Bug Fixes

* align mobile finance headers ([e6cd857](https://github.com/Kirbyyy81/idea-dump/commit/e6cd85710ed7bafad9f419df461a31447b7ee882))

## [0.14.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.13.0...idea-dump-v0.14.0) (2026-09-06)


### Features

* add approved receipt parsing rules ([e5e79aa](https://github.com/Kirbyyy81/idea-dump/commit/e5e79aa6258322aa87517264a2771f05d6d28531))
* add observable finance learning schema ([7f28968](https://github.com/Kirbyyy81/idea-dump/commit/7f289684d8bc19cff28736062a2eadede6b5c1ed))
* apply learned finance ocr fields ([776fe2a](https://github.com/Kirbyyy81/idea-dump/commit/776fe2a353bca2dc5f3bd92909f3755325ee9c93))
* apply learned ocr sources ([dca0521](https://github.com/Kirbyyy81/idea-dump/commit/dca05216378e638343c7a40e29cd83f24d3d07ac))
* apply remaining finance OCR field templates ([ca6a481](https://github.com/Kirbyyy81/idea-dump/commit/ca6a4812d1ffaa743f5cd419a7ce452b95ca28ab))
* guard finance template learning and activation ([aef6789](https://github.com/Kirbyyy81/idea-dump/commit/aef67893dd8b1127889647fdc6d49ecc54ace45f))
* learn critical finance ocr fields ([718c730](https://github.com/Kirbyyy81/idea-dump/commit/718c73005c3f23d768473eff664fa7ffe6eec01e))
* learn finance ocr sources ([a76f665](https://github.com/Kirbyyy81/idea-dump/commit/a76f665351f5f9718aaa88a5597aa6c358c58675))
* learn from reviewed receipt sources and layouts ([c58bc69](https://github.com/Kirbyyy81/idea-dump/commit/c58bc69a92c92aa9c7fdbd5df075c4cf0ec63f56))
* scope parser learning to an upload cutoff ([95aef9c](https://github.com/Kirbyyy81/idea-dump/commit/95aef9c4b9cd1850c8bd659ac1a10d31e0c5870b))
* show finance learning summary ([7155a8f](https://github.com/Kirbyyy81/idea-dump/commit/7155a8fd26fe46c7732bf2bf54f29680fe359c53))


### Bug Fixes

* update vulnerable OCR service dependencies ([bf24b8f](https://github.com/Kirbyyy81/idea-dump/commit/bf24b8fa91b8a7793d3efdbb15e54075ba61493e))
* update vulnerable web tooling dependencies ([d39d1b3](https://github.com/Kirbyyy81/idea-dump/commit/d39d1b38d4e5d4613655ce3f82463584f3291f12))
* use portable finance learning sql ([41b6c6b](https://github.com/Kirbyyy81/idea-dump/commit/41b6c6b07d1d2fbb22cfd3dd75c057de3dcbe458))

## [0.13.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.12.0...idea-dump-v0.13.0) (2026-09-01)


### Features

* add finance payees ([22c9528](https://github.com/Kirbyyy81/idea-dump/commit/22c95284ac984bbe4f237dee32dbe08c73ffa601))
* add input field ([fc00f4d](https://github.com/Kirbyyy81/idea-dump/commit/fc00f4d18bebea7d6b24ca5572490e9c2c9a72c3))
* add responsive finance ledger filters ([4ef29a3](https://github.com/Kirbyyy81/idea-dump/commit/4ef29a3ef9ec28f0a21627a17c75223da8283dc9))
* add separate finance transaction editor ([03a0128](https://github.com/Kirbyyy81/idea-dump/commit/03a0128879e9265a4852b2bf9ca15bfac1d27ef5))
* confirm share handoff ([2a863c5](https://github.com/Kirbyyy81/idea-dump/commit/2a863c53f7fef3d13123f5793bde565d13a01ee4))
* consolidate finance reference data ([ba82f4e](https://github.com/Kirbyyy81/idea-dump/commit/ba82f4efe4525b52c9a00534bf6aec0d41fe1c2b))
* consolidate finance settings ([b0a28b2](https://github.com/Kirbyyy81/idea-dump/commit/b0a28b214816b667c09f33ab1cb0345acef03ecd))
* drop category metadata ([57960b3](https://github.com/Kirbyyy81/idea-dump/commit/57960b3adf3e14a531ce45b74e55b47b96e4af2e))
* expand finance OCR learning ([85193d1](https://github.com/Kirbyyy81/idea-dump/commit/85193d18e074660b77059cf4338a26cf2438f8f2))
* extend finance transaction filters ([483fcfe](https://github.com/Kirbyyy81/idea-dump/commit/483fcfeeaeb0f6ec52a52844c1bbecf7a5f1b305))
* group finance ledger by day ([d746df1](https://github.com/Kirbyyy81/idea-dump/commit/d746df12d5ae91e259030f3a19a6457a92fcdff9))
* improve finance form validation ([88f0a50](https://github.com/Kirbyyy81/idea-dump/commit/88f0a508610ccc7a022185eb6a25117f76226b69))
* refine finance transaction workflow ([762e451](https://github.com/Kirbyyy81/idea-dump/commit/762e4510452728225a803d6b330e4d866d876977))
* render finance dashboard ([3a3408d](https://github.com/Kirbyyy81/idea-dump/commit/3a3408da490ee339f71e2117deabc992d79d746e))
* scope finance share handoff ([209a549](https://github.com/Kirbyyy81/idea-dump/commit/209a549ab8177208c0e51ec540ffcae6091f757c))
* server render finance records ([213e254](https://github.com/Kirbyyy81/idea-dump/commit/213e2549dab91efe4ac277ff3dba029ebe97b88e))
* standardize project API responses ([3a364d5](https://github.com/Kirbyyy81/idea-dump/commit/3a364d59896e10a20e63e0cd652a1f9aee9899e6))
* unify finance categories ([c84ff3c](https://github.com/Kirbyyy81/idea-dump/commit/c84ff3c5ead6843db58c9a01f992c19f6f0292a0))


### Bug Fixes

* complete finance refactor ([e3ebf99](https://github.com/Kirbyyy81/idea-dump/commit/e3ebf99813e37d4e7dcaf28b48c0e6c01f9733a3))
* correct finance migration ([6309dd7](https://github.com/Kirbyyy81/idea-dump/commit/6309dd7dc8c6c4fcc8cb21049ac8aee508cd2e95))
* grant finance queue access ([d6cb459](https://github.com/Kirbyyy81/idea-dump/commit/d6cb459cd1c7937dd8cd763f13212f08b303d31c))
* keep sidebar visible while content scrolls ([3296b11](https://github.com/Kirbyyy81/idea-dump/commit/3296b11d9dc9f281fda508795128eafc4bba37d3))
* make finance failures actionable ([3206f04](https://github.com/Kirbyyy81/idea-dump/commit/3206f049b001b8828956e26ba98af0b9d0866349))
* make input field standalone ([1e61dc9](https://github.com/Kirbyyy81/idea-dump/commit/1e61dc9efc336d415d4fa1aed5a0c652e630e9d6))
* mark required fields ([a4ca5f2](https://github.com/Kirbyyy81/idea-dump/commit/a4ca5f272af1b4a930b9c14f5a6041c4a2c5de53))
* modernize supabase auth ([5d9e3d5](https://github.com/Kirbyyy81/idea-dump/commit/5d9e3d5a5fa253552f2b6ad743e4dc0bba9d5b09))
* move merchant to payee ([a493c7b](https://github.com/Kirbyyy81/idea-dump/commit/a493c7b3cfe57d0fa5959286b82f3d09de09e68e))
* parse reference labels ([0bb0c35](https://github.com/Kirbyyy81/idea-dump/commit/0bb0c3553906ca5208edc23020f75385aefb5f24))
* removed bottom border for app header ([f2a9c65](https://github.com/Kirbyyy81/idea-dump/commit/f2a9c65bab9a80152017ee3df019a4c518e66628))
* replace active finance shares ([daeeb1c](https://github.com/Kirbyyy81/idea-dump/commit/daeeb1cfd767364e5f42520732a4e230c3317fe7))
* secure finance ocr dependencies ([dd776f0](https://github.com/Kirbyyy81/idea-dump/commit/dd776f0ddff788068e418af509a6026752088045))
* smooth sidebar submenu transitions ([0cf885a](https://github.com/Kirbyyy81/idea-dump/commit/0cf885a7ac78e9b06d27022ef77582176fe17b62))
* trim finance api payloads ([cf74855](https://github.com/Kirbyyy81/idea-dump/commit/cf748558bcd8fe6f8cf330b1c2fd565dc24b86dd))

## [0.12.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.11.3...idea-dump-v0.12.0) (2026-07-27)


### Features

* add finance share batches ([bd01d0b](https://github.com/Kirbyyy81/idea-dump/commit/bd01d0bd5e2dba74b843ae6e11122cdce3392a61))


### Bug Fixes

* index share foreign keys ([6a87b99](https://github.com/Kirbyyy81/idea-dump/commit/6a87b99b4d4a16f7a2802991a9f8060100914b42))

## [0.11.3](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.11.2...idea-dump-v0.11.3) (2026-07-24)


### Bug Fixes

* deduplicate transaction retries ([640419d](https://github.com/Kirbyyy81/idea-dump/commit/640419d468f1f51fce8f175bd8ddbf440b55aed8))
* preserve finance ordering ([47e66c2](https://github.com/Kirbyyy81/idea-dump/commit/47e66c2bcf83ad1b5825f0a748707791723bb33d))

## [0.11.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.11.1...idea-dump-v0.11.2) (2026-07-23)


### Bug Fixes

* clarify finance semantics ([c5ea4ef](https://github.com/Kirbyyy81/idea-dump/commit/c5ea4efb528ee3ba86f4edad3d7a0ea53da6561c))
* improve keyboard interactions ([b498ab1](https://github.com/Kirbyyy81/idea-dump/commit/b498ab106494d49d8cf26e06919d5803a6fac2b3))

## [0.11.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.11.0...idea-dump-v0.11.1) (2026-07-23)


### Bug Fixes

* enforce finance dates ([448ea41](https://github.com/Kirbyyy81/idea-dump/commit/448ea416d4ee0b5399c80ade345da32b908b0f7e))
* protect finance integrity ([805295f](https://github.com/Kirbyyy81/idea-dump/commit/805295ff3815a1c20927cc17516cae5fe353efde))

## [0.11.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.10.1...idea-dump-v0.11.0) (2026-07-22)


### Features

* add OCR intake leases ([6b245b4](https://github.com/Kirbyyy81/idea-dump/commit/6b245b474332d6adf2488d092ab392482f00ca31))
* add Render OCR service ([b65a535](https://github.com/Kirbyyy81/idea-dump/commit/b65a5352439217c3db3dce7a8232fec8695c215d))
* upload finance OCR to Render ([299c1de](https://github.com/Kirbyyy81/idea-dump/commit/299c1de3fb205546b0c30d61451ec4527af8a5a6))


### Bug Fixes

* correct OCR migration SQL ([445d771](https://github.com/Kirbyyy81/idea-dump/commit/445d7715227dce65817c2579e2806c8f0bd1d788))

## [0.10.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.10.0...idea-dump-v0.10.1) (2026-07-14)


### Bug Fixes

* add source aliases ([48c5f0c](https://github.com/Kirbyyy81/idea-dump/commit/48c5f0c48a2a58a53ce45d163605a7e666da51fb))
* handle non-json finance errors ([07663cb](https://github.com/Kirbyyy81/idea-dump/commit/07663cb98c5226c600eaa32be07826fca5f741fa))
* improve finance OCR ([3988e86](https://github.com/Kirbyyy81/idea-dump/commit/3988e86f9c89d8e50978b5d2c98b7f24ac5bbc95))
* refresh renamed dimension references ([5f91572](https://github.com/Kirbyyy81/idea-dump/commit/5f91572e7898de9e7e1e620840c78e51876bbcae))

## [0.10.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.9.0...idea-dump-v0.10.0) (2026-07-13)


### Features

* add finance month picker ([63be26f](https://github.com/Kirbyyy81/idea-dump/commit/63be26f797e913a9b6bc4efbc4146f3309fb69ea))
* add finance navigation submodules ([e987c7f](https://github.com/Kirbyyy81/idea-dump/commit/e987c7ff01bdf469b1e86c0a363e72185d7b4e1a))
* add mobile shell ([81bde06](https://github.com/Kirbyyy81/idea-dump/commit/81bde06af3c433cde48dc314e678e4ea741b966a))
* add screenshot finance tracking ([948946f](https://github.com/Kirbyyy81/idea-dump/commit/948946f81276be98d3708eb4646b50861e16b66a))
* compact film workflow ([689abf8](https://github.com/Kirbyyy81/idea-dump/commit/689abf89c604e5702c961fdd44ca15e84a4ab512))
* harden finance workflows ([50cc486](https://github.com/Kirbyyy81/idea-dump/commit/50cc486f92371920c770d7c5395600bf04cde290))
* harden log viewer ([c483bf2](https://github.com/Kirbyyy81/idea-dump/commit/c483bf29c1bfbeef6b268f2c3e08c089ca0b5a22))
* nest auth routes ([fbd63ea](https://github.com/Kirbyyy81/idea-dump/commit/fbd63ea85743198ce3c5bb3d2be6b8ed5998fefb))
* prioritize magic links ([0105064](https://github.com/Kirbyyy81/idea-dump/commit/0105064bcd06c25afe720c342e2ae4e2da3f5842))
* redesign finance tracking around sources ([23df0f1](https://github.com/Kirbyyy81/idea-dump/commit/23df0f159010e713dda3db883b73b71e7629114b))
* refine auth header ([fd56195](https://github.com/Kirbyyy81/idea-dump/commit/fd5619562dfd960578e7cd4f818b77df226cd822))
* simplify film workflow ([cb2d659](https://github.com/Kirbyyy81/idea-dump/commit/cb2d659a1ba57651ffa41fed3c5f80206188b97d))
* unify auth flow ([07618e5](https://github.com/Kirbyyy81/idea-dump/commit/07618e555063e72b1ae52486e90ac2a2e711d4a0))


### Bug Fixes

* adapt film mobile ([936c071](https://github.com/Kirbyyy81/idea-dump/commit/936c071de9f731e58290ff838af122f1a2c2c43b))
* adapt log mobile ([0eead81](https://github.com/Kirbyyy81/idea-dump/commit/0eead81aa141cc7121a077924195fbd1cc9e9db5))
* adapt settings mobile ([a062562](https://github.com/Kirbyyy81/idea-dump/commit/a0625624169fa8ae9d4f486135eeba2d99ec9a38))
* adapt ticket mobile ([92cd811](https://github.com/Kirbyyy81/idea-dump/commit/92cd81106a977fea8122d66f6554869718289faa))
* align film pages ([95398ec](https://github.com/Kirbyyy81/idea-dump/commit/95398ec304e501f8bde307b8b0a5e5d01645cb64))
* align priority badge ([e67b194](https://github.com/Kirbyyy81/idea-dump/commit/e67b194d019fd8120ff0625a9cff77a1d6ab0145))
* align priority colors ([f101555](https://github.com/Kirbyyy81/idea-dump/commit/f101555d3ccf15893e896487d24ef08f77e6c271))
* allow review dimensions to be created inline ([17aee51](https://github.com/Kirbyyy81/idea-dump/commit/17aee5157e773610a87614b21d29c8a43ee0d3cc))
* center film workflow ([e7dfa53](https://github.com/Kirbyyy81/idea-dump/commit/e7dfa5348900452e43fdec403c7f2530ff1f689b))
* classify successful logs ([9923771](https://github.com/Kirbyyy81/idea-dump/commit/9923771c54e1c3ac8d8f94eebed283dcea2b30ec))
* collapse app sidebar ([a543d97](https://github.com/Kirbyyy81/idea-dump/commit/a543d97319b57c41c59988033eea7ea82edb8fac))
* enforce Supabase data integrity ([403df0c](https://github.com/Kirbyyy81/idea-dump/commit/403df0cdfec6ddca8769ad34a8cb6b739fd91d73))
* expand sidebar from logo ([956eeab](https://github.com/Kirbyyy81/idea-dump/commit/956eeabb74a4c42270f18d8239b2e8b40ced56fc))
* harden authorization ([d485699](https://github.com/Kirbyyy81/idea-dump/commit/d485699849223a04cc665bd6ac6dce0ecaddee8c))
* harden pwa offline ([097584c](https://github.com/Kirbyyy81/idea-dump/commit/097584c5c80a96e234264619d5d79787e200c95b))
* harden server access boundaries ([fd9dabb](https://github.com/Kirbyyy81/idea-dump/commit/fd9dabb1438cb034cc3cb99412a4e562ce2572b1))
* hide completed film steps ([479a689](https://github.com/Kirbyyy81/idea-dump/commit/479a689919aefcd376b065a6b8ce72f04e832cf0))
* improve finance receipt parsing ([4b1c9b1](https://github.com/Kirbyyy81/idea-dump/commit/4b1c9b1b0538d6379db540b489e89939928f367f))
* improve form accessibility ([4a867fb](https://github.com/Kirbyyy81/idea-dump/commit/4a867fbcc3cf70dcb76bc6b64250a27d57b84ee4))
* improve mobile access ([c5beb15](https://github.com/Kirbyyy81/idea-dump/commit/c5beb155997b83a5cb3654db388c1eff28e19082))
* move migration files ([3d36a6d](https://github.com/Kirbyyy81/idea-dump/commit/3d36a6df8061110e32c04bec35bcc9815063ccdd))
* move roll details action ([2fd7218](https://github.com/Kirbyyy81/idea-dump/commit/2fd721808d36efc7c6922f525cdb38ca8722fe48))
* persist app shell ([f274660](https://github.com/Kirbyyy81/idea-dump/commit/f274660a92327bfcd5275cd3299c3d24194755de))
* polish sidebar spacing ([e252360](https://github.com/Kirbyyy81/idea-dump/commit/e2523603fd4623384368435e1eeb044f95201062))
* preserve Supabase cron owner ([5772ea6](https://github.com/Kirbyyy81/idea-dump/commit/5772ea6204f578cdee11b463b0c749b5418948b5))
* prevent mobile nav label clipping ([e02c975](https://github.com/Kirbyyy81/idea-dump/commit/e02c97599e66043be67a9b265801ae74b0712690))
* prevent sidebar glyph clipping ([0f22187](https://github.com/Kirbyyy81/idea-dump/commit/0f221873370f80e9f8327fbfe279c065d074399a))
* refine mobile module visibility ([75178fb](https://github.com/Kirbyyy81/idea-dump/commit/75178fbc356b90608c30ffc1fd8cd5125251ae5e))
* refine project mobile ([bcf3253](https://github.com/Kirbyyy81/idea-dump/commit/bcf3253b8402c9bbedf23df129ce57df77d862b8))
* remove dashboard recent rolls ([942b821](https://github.com/Kirbyyy81/idea-dump/commit/942b821963a410a8321f4d34514202e5eabd155f))
* reuse priority indicator ([b1a2266](https://github.com/Kirbyyy81/idea-dump/commit/b1a22668bca85164b056043576d3228b380c4d59))
* secure film media workflows ([16fd57a](https://github.com/Kirbyyy81/idea-dump/commit/16fd57a36a3b3ea3c28934400f72e2b9065e3a9e))
* show priority labels ([15df319](https://github.com/Kirbyyy81/idea-dump/commit/15df319cbdb8e230288e57a3847143ca167eee8d))
* simplify film metrics ([189ac54](https://github.com/Kirbyyy81/idea-dump/commit/189ac549ee47b8c1828d19e8485e67c5cacb18d1))
* simplify finance upload guidance ([d8ca281](https://github.com/Kirbyyy81/idea-dump/commit/d8ca281654bdfa27daee82716524b94709e3aaeb))
* update position of sign in and create new ([3574846](https://github.com/Kirbyyy81/idea-dump/commit/3574846c4ad3d9a83cc21743e4e03e0736311cb1))
* use priority indicator ([7ac5d5e](https://github.com/Kirbyyy81/idea-dump/commit/7ac5d5eb26703008240f81731cfca29d3864555d))

## [0.9.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.8.3...idea-dump-v0.9.0) (2026-07-09)


### Features

* add project toasts ([73bbba4](https://github.com/Kirbyyy81/idea-dump/commit/73bbba4ce8e4e0e7bf024d7f49c3d0d87341395d))
* add pwa runtime ([5de0cab](https://github.com/Kirbyyy81/idea-dump/commit/5de0cabfe1313b684c0c02ab541aaf2d3a08fbe1))
* add roll stepper ([70fafda](https://github.com/Kirbyyy81/idea-dump/commit/70fafda3274962973277d8790da59c3a785c34c3))
* compact access control ([6182ede](https://github.com/Kirbyyy81/idea-dump/commit/6182ede35fff0d7ad4e5e6f13dae9398eefaedd2))
* enhance film rolls ([8482ef0](https://github.com/Kirbyyy81/idea-dump/commit/8482ef08326e798e83c7e43d05c5c252c9307071))
* move api docs ([fed8bd4](https://github.com/Kirbyyy81/idea-dump/commit/fed8bd47b83b9540fa8145e843e9d2c568c3bba2))
* pin sidebar ([daf7c31](https://github.com/Kirbyyy81/idea-dump/commit/daf7c31007637cc9a28879303c8fa58a8b6f6f39))
* revamp film dashboard ([b3aba4c](https://github.com/Kirbyyy81/idea-dump/commit/b3aba4cd045b4655c147143ec2914c8b0ed20fd5))
* search access modules ([2b2a726](https://github.com/Kirbyyy81/idea-dump/commit/2b2a726525ef975c2be96553053827d00ce5b7ec))


### Bug Fixes

* add film photobook contact sheet ([c101a4f](https://github.com/Kirbyyy81/idea-dump/commit/c101a4f326c19a4a38a2c52e9db58322338ca144))
* add reusable file upload control ([8fd4574](https://github.com/Kirbyyy81/idea-dump/commit/8fd45748ae7c5691a7ba8299d74ac16419e06637))
* auto-promote film roll status ([e04e633](https://github.com/Kirbyyy81/idea-dump/commit/e04e633702a391097207cb922ab3d5ee02113dbc))
* changed naming of processing only to type ([6003db7](https://github.com/Kirbyyy81/idea-dump/commit/6003db74073c325f25cbc7f15e0906507b3c24a5))
* clarify film roll details form ([8797f82](https://github.com/Kirbyyy81/idea-dump/commit/8797f8295a8f553b3260e01267f8c277f592ad09))
* clean up film processing form ([243b121](https://github.com/Kirbyyy81/idea-dump/commit/243b121fe37664ba3f2edc0d70d938966e218352))
* compact roll form ([876ac4f](https://github.com/Kirbyyy81/idea-dump/commit/876ac4f83ba9bda00f477ce68ef4548fa0b21327))
* focus photobook view ([4b8dbe6](https://github.com/Kirbyyy81/idea-dump/commit/4b8dbe6ba440b1a867c6ce79becf5c8b941d84e0))
* improve google drive photo sync ([5ce6f27](https://github.com/Kirbyyy81/idea-dump/commit/5ce6f2766f79a222141b82f6582b9fca4e5ed327))
* prevent caret on film action links ([28c3ac3](https://github.com/Kirbyyy81/idea-dump/commit/28c3ac3cee903d325738b816f5502df6c6c8571d))
* remove film shelf caption block ([d51b6c5](https://github.com/Kirbyyy81/idea-dump/commit/d51b6c5330d0f96dad9224b2392d9c3854a048a0))
* resize film strip ([69f48fe](https://github.com/Kirbyyy81/idea-dump/commit/69f48fea2ef83d4d4e6c569bd1eee2673c0ae9ec))
* route film cupboard to photobook ([ac03797](https://github.com/Kirbyyy81/idea-dump/commit/ac03797b79c0b285eb81a49dbacea90947f2f747))
* suppress caret on action links ([d084878](https://github.com/Kirbyyy81/idea-dump/commit/d084878ce97aea5187e9f9e9a9b973b16d765ba2))
* update film schema snapshot ([3aa58fe](https://github.com/Kirbyyy81/idea-dump/commit/3aa58feacda4e39aa5699bc3fa3d1812bdc2edba))

## [0.8.3](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.8.2...idea-dump-v0.8.3) (2026-07-02)


### Bug Fixes

* add animation for status update ([89075e4](https://github.com/Kirbyyy81/idea-dump/commit/89075e4f4a3fe375c708a220cf75cafee88bb869))

## [0.8.2](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.8.1...idea-dump-v0.8.2) (2026-07-01)


### Bug Fixes

* clarify ticket sidebar labels ([4f3b103](https://github.com/Kirbyyy81/idea-dump/commit/4f3b103b4903e909d92bf4ff0be1fb6164b794cb))
* disambiguate film photos embed ([2ea075f](https://github.com/Kirbyyy81/idea-dump/commit/2ea075f9e22dc0ec5f9b3b6975f8ca03268b066c))
* load film rolls without processing embed ([d733c39](https://github.com/Kirbyyy81/idea-dump/commit/d733c39ce64b820e3c9f9df4597a1ceb744a3907))
* prevent control text selection ([72b7bbd](https://github.com/Kirbyyy81/idea-dump/commit/72b7bbdbaad2c2a6899389720e6640ece66765a8))
* refine sidebar hover ([26b59de](https://github.com/Kirbyyy81/idea-dump/commit/26b59de44478eaa34c6f73dde0afa1e97924f1b5))
* restore project notes writes ([68e3917](https://github.com/Kirbyyy81/idea-dump/commit/68e39179fcb3990042313a06d62ad3a9957d68c8))

## [0.8.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.8.0...idea-dump-v0.8.1) (2026-06-29)


### Bug Fixes

* resolve broken merge conflict in film page ([712791f](https://github.com/Kirbyyy81/idea-dump/commit/712791f4fe27ad785484e1e75778566d1f93c069))

## [0.8.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.7.0...idea-dump-v0.8.0) (2026-06-29)


### Features

* move api tools ([3c64b3d](https://github.com/Kirbyyy81/idea-dump/commit/3c64b3d77fdb81a4e797549fa82a93c0256f1ffa))


### Bug Fixes

* refactor film canister design ([0903c4a](https://github.com/Kirbyyy81/idea-dump/commit/0903c4a9c11c368987cb677ffacc23da0906294e))
* remove duplicate film strip from canister ([d6047b2](https://github.com/Kirbyyy81/idea-dump/commit/d6047b20c49ab76f4935b77b689d2ca858a423c6))
* slide film strip without moving canister ([1bd9bb2](https://github.com/Kirbyyy81/idea-dump/commit/1bd9bb24a511f33534ed66966bda390255d7a5b2))

## [0.7.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.6.0...idea-dump-v0.7.0) (2026-06-27)


### Features

* add AccessContext for server-side RBAC propagation ([a8bd2a9](https://github.com/Kirbyyy81/idea-dump/commit/a8bd2a9ab7d2f9151966338a910b5be0f472ecea))
* add server actions for access control admin ([7e73065](https://github.com/Kirbyyy81/idea-dump/commit/7e73065adc7644f59e34148dbbf10855529d1496))
* merge film processing records into rolls ([d9c07e1](https://github.com/Kirbyyy81/idea-dump/commit/d9c07e1a2db6db5c069125bb7104597c1ba610c4))


### Bug Fixes

* align sidebar module rows ([063cbda](https://github.com/Kirbyyy81/idea-dump/commit/063cbdaab175e6d07d638077951781d9b0658596))
* app shell and loading indicator ([a4271da](https://github.com/Kirbyyy81/idea-dump/commit/a4271da4cc42878db6044fb8d0763727b681402f))
* removed duplicate app shell import ([e991c0f](https://github.com/Kirbyyy81/idea-dump/commit/e991c0f856c336f5336d556b5bd4eedc01daa41c))
* repair project detail page loading ([fc03f93](https://github.com/Kirbyyy81/idea-dump/commit/fc03f935e563207b10133792099143accf9190f5))
* simplify projects sidebar group ([42ca2ea](https://github.com/Kirbyyy81/idea-dump/commit/42ca2ea11284052985b5cd2dcd083b8da0a768b6))

## [0.6.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.5.0...idea-dump-v0.6.0) (2026-06-26)


### Features

* add log viewer rbac ([ca728da](https://github.com/Kirbyyy81/idea-dump/commit/ca728da7ec6c468406104b384d37fa2ce5821e23))
* changed expand collapse to use chevron icon and removed upload file panel ([883b9e7](https://github.com/Kirbyyy81/idea-dump/commit/883b9e7e272059fd362821fbe3725aa8f14d13b3))
* improve log viewer ([890cc9e](https://github.com/Kirbyyy81/idea-dump/commit/890cc9e87d0699ca53b8e456d67b7d8c3c143970))
* refine log timeline ([ebc2e1c](https://github.com/Kirbyyy81/idea-dump/commit/ebc2e1ce020a99c1e233933b717c3ef7fe412c7a))
* source module metadata ([8c2fc54](https://github.com/Kirbyyy81/idea-dump/commit/8c2fc54af3db2b198e1fb0374c2339625057753b))


### Bug Fixes

* confirm access saves ([85553ab](https://github.com/Kirbyyy81/idea-dump/commit/85553abbe2e7c55ad6764ae7081739932ec5a318))
* derive access managers ([fc5001c](https://github.com/Kirbyyy81/idea-dump/commit/fc5001cc0127ab6aa3412526160f05e1fda41bc6))
* handle dashboard modules ([6b017e1](https://github.com/Kirbyyy81/idea-dump/commit/6b017e1126ca1ea52aee3cb292d0c98b83f0e8fc))
* harden logs api ([6cfd88c](https://github.com/Kirbyyy81/idea-dump/commit/6cfd88c2adf423e9ab95bcef4a7a0164ccde3571))
* repair rbac updates ([a4a9012](https://github.com/Kirbyyy81/idea-dump/commit/a4a9012377e96a5eeac1699c86e33b5bf75bfb73))
* simplify loading buttons ([21ded10](https://github.com/Kirbyyy81/idea-dump/commit/21ded10181a354bca0e626c67be090225f3703e6))
* use white button loader ([f347011](https://github.com/Kirbyyy81/idea-dump/commit/f347011aa1f3dda1e7a75a2628756a8acddcef0e))

## [0.5.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.4.1...idea-dump-v0.5.0) (2026-06-17)


### Features

* add film journal module ([e5ba986](https://github.com/Kirbyyy81/idea-dump/commit/e5ba98607176aa31dd3044c439dd23eab77cb5ec))

## [0.4.1](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.4.0...idea-dump-v0.4.1) (2026-06-16)


### Bug Fixes

* changed tickets side bar display to be sub page for raising and managing ([1248709](https://github.com/Kirbyyy81/idea-dump/commit/12487096e58ff40ae64702685b051749efbc2fd5))

## [0.4.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.3.0...idea-dump-v0.4.0) (2026-05-09)


### Features

* add ticket data and api ([bb61ee1](https://github.com/Kirbyyy81/idea-dump/commit/bb61ee126518615e1be75f85fa35a9ac86945b98))
* add ticket navigation ([d841cdd](https://github.com/Kirbyyy81/idea-dump/commit/d841cdd6a2bd251a137a9ed5ab2a5bb8e72a5f37))
* add ticket pages and components ([a8e2a2b](https://github.com/Kirbyyy81/idea-dump/commit/a8e2a2bd97f71213f1ac67fe4a188eb160c6a53b))
* integrate tickets into projects ([fc2fc13](https://github.com/Kirbyyy81/idea-dump/commit/fc2fc138f45f7053992420289bb2c096682ce2d4))


### Bug Fixes

* change fate formatting for markdown table to be DDMMYYYY ([421914d](https://github.com/Kirbyyy81/idea-dump/commit/421914dac8f906930280cde184b48f9c4edfe8c7))
* update equipment and tools to show as bullet points ([53e6ad2](https://github.com/Kirbyyy81/idea-dump/commit/53e6ad21e711c75295ce0ed0a1df3b76cc703144))

## [0.3.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.2.0...idea-dump-v0.3.0) (2026-04-24)


### Features

* add description for each module ([23eeae6](https://github.com/Kirbyyy81/idea-dump/commit/23eeae6720fc0c9f081c9ab49d8fa67b33456fdb))
* refine api guide ([20b6603](https://github.com/Kirbyyy81/idea-dump/commit/20b6603cca9c0beff6c0a1097fd3d1a5cdb26057))

## [0.2.0](https://github.com/Kirbyyy81/idea-dump/compare/idea-dump-v0.1.0...idea-dump-v0.2.0) (2026-04-17)


### Features

* add access control module ([f70f688](https://github.com/Kirbyyy81/idea-dump/commit/f70f6883e7a32f59f9c581ddbb01b680c6554dc7))
* add api docs ([a90aac6](https://github.com/Kirbyyy81/idea-dump/commit/a90aac67f9f3b8a4a66eb02baabd5fd815420119))
* add log filters ([c7f18ca](https://github.com/Kirbyyy81/idea-dump/commit/c7f18cae6ece047f20deb9d9aaaa43290ef1d8b2))
* add logo and favicon ([c196366](https://github.com/Kirbyyy81/idea-dump/commit/c196366ddd816e4668836aee3255ae811054e8f8))
* add module rbac ([076d00f](https://github.com/Kirbyyy81/idea-dump/commit/076d00f222cd006511d5b7ca34a77ccc9ca381bb))
* add role creation ([ff08042](https://github.com/Kirbyyy81/idea-dump/commit/ff08042e93fb059105cd7a88458e8d6d27aac9be))
* add settings app shell ([153d952](https://github.com/Kirbyyy81/idea-dump/commit/153d9525670241334bb3cc29ad87799320a666d6))
* add shared AlertDialog component with global error handling ([6a9ac88](https://github.com/Kirbyyy81/idea-dump/commit/6a9ac882533b0d3f944c8808de34c47e31f9b270))
* add ui components and library utilities ([cc505ee](https://github.com/Kirbyyy81/idea-dump/commit/cc505ee2d5067ff5f8852760e599f84a421f0943))
* **auth:** add middleware and login page with magic link support ([4500f67](https://github.com/Kirbyyy81/idea-dump/commit/4500f67266b9a8a600530c38a86c21846dc18ca3))
* **auth:** add password authentication support ([f96fa11](https://github.com/Kirbyyy81/idea-dump/commit/f96fa115388990b8a460783929690d120fe57be9))
* **auth:** add signup and reset flows to make password login usable ([9d2f0dd](https://github.com/Kirbyyy81/idea-dump/commit/9d2f0ddd8da74d15c0bf4ad4b75a2a3f17ea8419))
* **auth:** enforce authentication on all routes ([85c0deb](https://github.com/Kirbyyy81/idea-dump/commit/85c0debe060b14fcac3cd29451921af1c4275303))
* **auth:** switch from magic link to OTP code verification ([3cc7f78](https://github.com/Kirbyyy81/idea-dump/commit/3cc7f78aba6823d5e590f4f1b72bfe025a86e8e3))
* **dashboard:** add search filter, status filter, and New Project button ([8350ee4](https://github.com/Kirbyyy81/idea-dump/commit/8350ee4287b0cf5831f4becc609963708b286c5a))
* **dashboard:** connect frontend to backend API with CRUD operations ([82bef36](https://github.com/Kirbyyy81/idea-dump/commit/82bef36d812345ce74b475235f44401f295b6109))
* ideate new prd for aem article creation [#004](https://github.com/Kirbyyy81/idea-dump/issues/004) ([3294565](https://github.com/Kirbyyy81/idea-dump/commit/32945652efcc02595e009b64d597d506da458105))
* implement new article creation page with tools ([f47548a](https://github.com/Kirbyyy81/idea-dump/commit/f47548aae85f82310c9fb0c97aaa0802f6cdc936))
* implement weekly productivity log feature ([de604c9](https://github.com/Kirbyyy81/idea-dump/commit/de604c9ef4545e6af889175b900ea6a5804d3425))
* initialize app directory structure ([fb59fb2](https://github.com/Kirbyyy81/idea-dump/commit/fb59fb283e2e3e718fc2f5349c438c8487afb0f4))
* **logs:** move export markdown to header next to New Entry button ([74bf24e](https://github.com/Kirbyyy81/idea-dump/commit/74bf24e8726eed93bbd970992f9b0c7907922cb7))
* **notes:** render markdown ([2d6c588](https://github.com/Kirbyyy81/idea-dump/commit/2d6c588c760da9117a21e35b0dddbae6461ef6e2))
* **prd:** drag drop import ([895e966](https://github.com/Kirbyyy81/idea-dump/commit/895e966619e689de9584c78a46bab57f6218527b))
* redesign access control ([4093a8d](https://github.com/Kirbyyy81/idea-dump/commit/4093a8d5e687972ce0d984465e9b79f6aa7f501b))
* refine access table ([1146592](https://github.com/Kirbyyy81/idea-dump/commit/1146592c46d5003a3c1f342dee5b2aff37f39edc))
* **settings:** add API keys endpoint with secure hash storage ([55a18c2](https://github.com/Kirbyyy81/idea-dump/commit/55a18c28885a3ac38fe703e3129e0ab38fcccee4))
* **settings:** show version footer ([e84b908](https://github.com/Kirbyyy81/idea-dump/commit/e84b9084d543928c0562174425ea61378eced5bf))
* **sidebar:** replace status filters with collapsible project list ([66cadce](https://github.com/Kirbyyy81/idea-dump/commit/66cadceca1a49ee297c50e4893a8641c0aa80ee7))
* **status:** add deployed workflow ([cb79e91](https://github.com/Kirbyyy81/idea-dump/commit/cb79e91b37e0345ba0c5b0737bf07235af32629b))
* toggle new role row ([6e12b05](https://github.com/Kirbyyy81/idea-dump/commit/6e12b05af2f53f9d7ac6e0b71e142ca2aa5a48de))
* **ui:** add Aceternity-style loaders and use PageLoader across all pages ([1079600](https://github.com/Kirbyyy81/idea-dump/commit/1079600bcec5bd461c7d9b7e812025223a252215))
* unify api hub ([6434ae7](https://github.com/Kirbyyy81/idea-dump/commit/6434ae7208a244b3be536d75df2127b8013bbf18))
* **weekly-log:** improve CLI scripts and secure API key handling ([c7d0885](https://github.com/Kirbyyy81/idea-dump/commit/c7d0885ea749c2bf51ff1e8452fe6a177ef99686))


### Bug Fixes

* add missing formatDate import ([c0eaae0](https://github.com/Kirbyyy81/idea-dump/commit/c0eaae030858cf497f63d1f76a1e2ce87001cb9d))
* add missing inferStatus import ([749b902](https://github.com/Kirbyyy81/idea-dump/commit/749b9021621b3406c74aa040a16cacda5ee4fc1c))
* add missing Project and Note type imports ([6757af4](https://github.com/Kirbyyy81/idea-dump/commit/6757af43b92b46a9e878bb235112cccb63641072))
* align rbac access ([57074be](https://github.com/Kirbyyy81/idea-dump/commit/57074be9aac0f1b1e06e30ddcaac77b22ba9f5a5))
* allow for api key generation ([5343bc6](https://github.com/Kirbyyy81/idea-dump/commit/5343bc6f80eda726468bdf00b89232a3d91acdbf))
* **api:** return empty data for unauthenticated users on /api/logs ([bd7a61f](https://github.com/Kirbyyy81/idea-dump/commit/bd7a61fcacf26b25fa42ce5c75996b006b2c4152))
* **auth:** avoid export prerender ([58920e1](https://github.com/Kirbyyy81/idea-dump/commit/58920e1fae382e6699f31ee3423c7afef5bf61f0))
* **auth:** complete magic link login ([ae3bd26](https://github.com/Kirbyyy81/idea-dump/commit/ae3bd260563b60944552e2c2e5aae3adc9023f44))
* **auth:** handle login code ([2297d6a](https://github.com/Kirbyyy81/idea-dump/commit/2297d6ad06c5455d11fe1f4551d54ec2154d61d4))
* **auth:** handle Supabase error query params in callback ([8eda9c0](https://github.com/Kirbyyy81/idea-dump/commit/8eda9c00bb839bfe2662954dd6579eda8eef80de))
* **auth:** improve error logging in callback route ([82ba889](https://github.com/Kirbyyy81/idea-dump/commit/82ba889d3a5045832725918ea13648f66822ce59))
* **auth:** reload after login ([b43dd9c](https://github.com/Kirbyyy81/idea-dump/commit/b43dd9c5864c65302ec80fd41aa5be470f0184e5))
* **auth:** stabilize session flow ([b9ac481](https://github.com/Kirbyyy81/idea-dump/commit/b9ac481501ea30c5785de843c7914af3bd405e90))
* **build:** add missing lib/icons module ([ba0e639](https://github.com/Kirbyyy81/idea-dump/commit/ba0e6399a4cbc61e8538e5eedee031deb5dac817))
* CookieOptions to set and removeOptions ([218c880](https://github.com/Kirbyyy81/idea-dump/commit/218c880eb14021a9e0c4a66711d58722452e4856))
* implement design tokens ([f78a5c0](https://github.com/Kirbyyy81/idea-dump/commit/f78a5c0bce61fec1e017679b15eb48bc22d2a4a0))
* **middleware:** add explicit type for cookiesToSet parameter ([78e90a9](https://github.com/Kirbyyy81/idea-dump/commit/78e90a91465b79278725d365614d63466a122645))
* normalize log content ([f220145](https://github.com/Kirbyyy81/idea-dump/commit/f220145ab15ad0c53d40104b976921d298e46136))
* scope agent logs ([695ad09](https://github.com/Kirbyyy81/idea-dump/commit/695ad0976d0cc22f83d2b0c41a9c676f0671a154))
* show agent logs ([4d770fa](https://github.com/Kirbyyy81/idea-dump/commit/4d770fa036f5bbd414699b2e5b9277c2058c649d))
* stabilize auth flow ([1ad7111](https://github.com/Kirbyyy81/idea-dump/commit/1ad7111ba9826cc4d840c0c537ae9aed77f670b4))
* type cookie adapter ([1cbd290](https://github.com/Kirbyyy81/idea-dump/commit/1cbd290672e5dafe8807e0ff1b0ae13faac64910))
* use bg-bg-elevated for AlertDialog background ([148ed7a](https://github.com/Kirbyyy81/idea-dump/commit/148ed7a9d0264f28776c916f4e809fe157feed4a))
* use service role client for agent API operations ([5f33ea1](https://github.com/Kirbyyy81/idea-dump/commit/5f33ea14b98dbb6cfa46033dca0ea489b89bdd01))
