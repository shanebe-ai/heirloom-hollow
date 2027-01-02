# Heirloom Hollow

A cosy farming life game for phones. Inherit your grandmother's overgrown farm, fall in love, raise a family, and one day hand the farm to your child, who carries on as the next player.

New here? Read the [player guide](PLAYER_GUIDE.md).

Live at http://37.27.80.77:3005

## What works so far

**Moving in**
* Choose your farmer (Rosa, Rowan, Ivy or Reed), a name of your own and a backpack, a purse or no bag. Names are kind and one of a kind: Rosie belongs to the florist
* A password keeps the farm yours. Log in on any phone with your farmer's name and password, log out from the Farm menu, or carry the farm code across
* Hazel's letter and a first steps guide for new farmers

**The farm**
* Tap to walk (arrow keys or WASD on a computer). Hoe, plant, water from the pond, and pick ripe crops: four for each season
* The shipping box pays overnight; sleep in the farmhouse bed, or pass out at 2am and lose a few coins
* A day lasts 12 real minutes, dusk falls from 6pm, and seasons turn every 14 days
* Marigold's flower stall stands on the farm, and Bramble the fox sits by the pond
* Saves live on the server, keyed by the farm

**Hollow Square**
* Walk off the east edge of the farm into town: a square with a fountain and noticeboard, the river, a bridge and a dock
* Building fronts with hanging signs: the General Store, Café, Bakery, Library, Mayor's House, Clinic, Smithy, Weaving Shop, Tea House, Pottery and two cottages. Tap a door for its shop, or a sign saying when it opens
* The General Store sells seeds, fertiliser (one extra stage on the first watered night) and a bigger watering can that holds 40. It keeps 9 to 5 and shuts on rest days
* Meals restore energy: tea and pie at the café (once each a day), bread at the bakery

**June's ranch**
* East of town along the ranch road: June's ranch house, the barn, a paddock of cows and hens, and Hugo's beehives
* Hugo's honey shed sells honey on toast

**Everyone**
* All 24 townsfolk keep daily schedules (`shared/schedules.js`): they walk between their spots as the clock passes the times, go home at night, and two of them stroll out to the farm each day
* Names show above people when you are near or tap them
* Tap anyone to talk. They answer in their own voice with a face to match, and know where they are and what they are doing

**Hearts (Milestone 3)**
* Everyone has ten hearts, counted by code: the first chat each day, gifts, and five times the gift on their birthday. A week without a word cools a friendship, never below a heart already earned
* Gifts from the bag while talking, one a day each. Each person loves, likes and dislikes particular things (`shared/hearts.js`); the game decides the points and the AI only hears how they feel about it, and reacts in voice and face
* 51 hand written scenes (`shared/scenes.js`): each love interest at 2, 4, 6 and 8 hearts in their usual places, and a thank you from everyone else at 5. At 8 hearts a love interest asks to go steady, a real choice; yes ends with a first kiss, shown simply, and they visit the farm every evening after. The game is PG 13
* Take away food (pie, bread, honey) to eat later or give, and little gifts at the pottery, weaving shop and library
* A Friends page in the Farm menu, and small effects for farm work: sparkles, water drops, dust, floating hearts
* Sound, off by default, toggled in the Farm menu and synthesised in the browser with the Web Audio API, so there are no audio files and no licences

**Seasons (Milestone 4)**
* Sixteen crops, four a season (`shared/rules.js`): turnips, strawberries, potatoes and pink tulips in spring; tomatoes, corn, blueberries and melons in summer; pumpkins, eggplant, cranberries and yams in autumn; kale, snow peas, radishes and winter roses in winter. The store only sells the season's seeds, and out of season crops wither when the season turns
* Weather rolled by the date, so it is the same on every phone: sun, cloud, rain, summer storms and winter snow. The first week is always fair. Rain waters the field; a storm flattens one crop unless there is a scarecrow. People head indoors when it is wet. The clock shows the sky, and the map shows rain, snow, spring petals, autumn leaves and summer fireflies at night, with a tint for each season
* Fennick at the smithy builds a coop, a barn and a scarecrow. June sells chicks, calves and hay. Animals wander their pens; tap one to feed hay and pet it. Fed and happy, hens lay eggs and cows give milk each morning. In summer they graze for themselves
* The Flower Festival on Spring 14, 10am to 4pm (`shared/festival.js`): the shops shut, everyone gathers round the fountain under bunting, the Mayor judges a three flower contest by code (rarity, plus variety), and from 3pm you can ask someone to dance, which takes four hearts or going steady

**Family (Milestone 5)**
* Fennick at the smithy builds a farmhouse extension (5000 coins) that adds a kitchen with a stove and a sunlit nursery with a wooden cradle
* Cooking at the farmhouse stove (`shared/cooking.js`): ten seasonal recipes made from crops, eggs, milk, honey and fish. Eat them from your bag for energy, ship them, share them at Lantern Eve, or give them as gifts
* Fishing (`shared/fishing.js`): buy a fishing rod at the General Store (500 coins) and cast at the farm pond, the Hollow River, or the town dock. Six seasonal fish (minnow, perch, sunfish, trout, carp and pike) caught with a cast and reel timing bar
* Proposal, wedding and married life (`shared/family.js`): at ten hearts with the person you are going steady with and the farmhouse extended, buy a silver band at the smithy (1000 coins) and propose. Three days later the valley gathers in Hollow Square for the wedding, your spouse moves into the farmhouse, keeps their own schedule, and helps out on the farm some mornings
* A baby in the nursery: fourteen married days after moving in together with the extended farmhouse, you welcome and name a baby, who sleeps in the cradle and can be rocked and cuddled each day
* A festival every season on day 14, 10am to 4pm (`shared/festival.js`): the Flower Festival in spring, the River Regatta fishing weigh in in summer, the Harvest Fair three item basket in autumn, and the Lantern Eve community feast in winter, each with a 3pm dance

See [PLAYER_GUIDE.md](PLAYER_GUIDE.md) for how to play.

## The townsfolk's voices

Townsfolk talk through free AI providers, tried in order: ai&, then Groq, then Gemini. If none answer, they use their written lines, so the game never waits on the AI. The game decides everything else; the AI only chooses what they say and which face they make.

* Each character's personality is in `server/characters.js`
* Replies are checked before they are shown: short, in character, no swearing or anything unsuitable, and never "as an AI"
* Each player gets a few lines a minute, with a daily cap for the whole server
* Characters remember the last few things said to them, kept in the farm's save so it follows the farmer to any phone
* `/api/health` shows which voices are switched on and how their last call went, never the keys, and how many farms were played today, this week and in all (counts only, never names)

Keys go in `.env` (copy `.env.example`). Leave them blank and everyone uses written lines.

## Running it

    npm ci
    npm run build
    npm start

Then open http://localhost:3005

Tests: `npm test`

## The art

Every character is drawn on a magenta background, then cleaned into true pixel art by the scripts in `art/tools`. To rebuild all portraits and sprites from the raw images in `art/source`:

    cd art && sh tools/build_all.sh

## Deploying

Server 1 checks GitHub every minute (`scripts/autodeploy.sh`, run from root's crontab). When main has new commits it pulls them, rebuilds and restarts the game with pm2. Its log is in /var/log/heirloom-deploy.log.

## Roadmap

1. **A farm.** Choose a farmer, hoe, plant, water, harvest, ship, sleep. *Done.*
2. **Hollow Square.** The town, its shops and hours, 24 townsfolk with schedules and AI voices, June's ranch, logging in by name and password. *Done.*
3. **Hearts.** Daily chats, gifts by taste, birthdays, 51 hand written scenes, going steady and a first kiss. *Done.*
4. **Seasons.** Sixteen crops, weather, a coop, a barn and animals, and the Flower Festival. *Done.*
5. **Family.** A proposal and a wedding in the square, a spouse who moves in, a bigger house with a kitchen and a nursery, and a baby. Cooking, fishing, and a festival every season. *Done.*
6. **Heirloom.** The years pass, the child grows up, and the farm passes to them as the next player, with the friendships and keepsakes that carry over.
