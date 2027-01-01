// Heart scenes (Milestone 3): written by hand, triggered by code. A scene plays
// the next time the farmer talks to someone with enough hearts, in the right
// place. Lines are [speaker, mood, text]; 'you' is the farmer. {name} is the
// farmer's name. At 8 hearts a love interest asks to go steady: a real choice.

import { dayIndex } from './hearts.js';

const S = (id, who, hearts, at, lines, extra = {}) => ({ id, who, hearts, at, lines, ...extra });

export const SCENES = [
  // Rosie, the shy florist
  S('rosie2', 'rosie', 2, ['flowerbeds', 'fountain_s'], [
    ['rosie', 'shy', 'Oh! {name}. I was just... talking to the tulips again. You heard that, didn\'t you.'],
    ['you', '', 'They looked like they were listening.'],
    ['rosie', 'happy', 'They always are. That\'s the nice thing about flowers. They never tell.'],
    ['rosie', 'shy', 'You can tell them things too, if you like. I won\'t listen. Much.'],
  ]),
  S('rosie4', 'rosie', 4, ['flowerbeds', 'fountain_s'], [
    ['rosie', 'neutral', 'This bed was Hazel\'s idea. She said the square needed something that wasn\'t grey.'],
    ['rosie', 'sad', 'I planted it the spring after she... well. Every bulb is one she gave me.'],
    ['you', '', 'She would love it.'],
    ['rosie', 'happy', 'You think so? Then I\'ll plant one for you, too. Right here in the middle.'],
  ]),
  S('rosie6', 'rosie', 6, ['flowerbeds', 'fountain_s'], [
    ['rosie', 'surprised', 'You came! I mean. Of course you came, you walk past every day. I just. Hello.'],
    ['rosie', 'shy', 'I made you something. It\'s silly. A little pressed tulip, in wax paper.'],
    ['rosie', 'shy', 'Pink tulips mean... it doesn\'t matter what they mean. Just keep it. Please.'],
    ['you', '', 'I\'ll keep it in Hazel\'s letter.'],
    ['rosie', 'happy', 'That\'s the nicest place anyone has ever kept anything of mine.'],
  ]),
  S('rosie8', 'rosie', 8, ['flowerbeds', 'fountain_s'], [
    ['rosie', 'shy', '{name}, can I say something without the tulips hearing? Come closer.'],
    ['rosie', 'shy', 'I think about you when I\'m watering. And when I\'m not watering. Which is a lot of the day.'],
    ['rosie', 'surprised', 'Would you... would you want to go steady? With me? You can say no. The flowers won\'t mind.'],
  ], { steady: true, yes: [
    ['rosie', 'happy', 'Yes? Really yes?'],
    ['rosie', 'shy', 'Then hold still a second.'],
  ], no: [
    ['rosie', 'sad', 'Oh. That\'s all right. Truly. You\'re still my favourite person to see at the beds.'],
  ] }),

  // Kai, the gruff blacksmith's apprentice
  S('kai2', 'kai', 2, ['smithy', 'cafe_left'], [
    ['kai', 'neutral', 'You again. Hold this. No, by the handle. The other end is hot.'],
    ['kai', 'neutral', 'Your hoe. Brought it in last week, didn\'t you? No, Fennick did. Edge was a disgrace.'],
    ['kai', 'happy', 'Fixed it. Don\'t thank me. Just don\'t hit any more rocks with it.'],
  ]),
  S('kai4', 'kai', 4, ['smithy', 'cafe_left'], [
    ['kai', 'neutral', 'My dad was a smith. In the city. Big forge, twelve men.'],
    ['kai', 'sad', 'He said I\'d never be good enough for it. So I came here, where nobody was watching.'],
    ['you', '', 'Somebody\'s watching now. Your work is good, Kai.'],
    ['kai', 'shy', '...Yeah. Well. Don\'t tell anyone I said any of that.'],
  ]),
  S('kai6', 'kai', 6, ['smithy', 'cafe_left'], [
    ['kai', 'shy', 'Made you a thing. It\'s a hook. For the farmhouse door. To hang your hat on.'],
    ['kai', 'neutral', 'The end is shaped like a leaf. Took four tries. Don\'t look at it like that.'],
    ['you', '', 'It\'s beautiful.'],
    ['kai', 'happy', 'It\'s a hook. ...But thanks.'],
  ]),
  S('kai8', 'kai', 8, ['smithy', 'cafe_left'], [
    ['kai', 'neutral', 'I\'m bad at this. So I\'m just going to say it.'],
    ['kai', 'shy', 'I like when you come by. I like it more than I like the forge, and I really like the forge.'],
    ['kai', 'surprised', 'Go steady with me. If you want. No pressure. Okay, some pressure.'],
  ], { steady: true, yes: [
    ['kai', 'surprised', 'Yeah? Huh. Okay.'],
    ['kai', 'happy', 'C\'mere, then.'],
  ], no: [
    ['kai', 'sad', 'Right. That\'s fair. Hook\'s still yours. ...Still come by, yeah?'],
  ] }),

  // Mira, the dreamy librarian
  S('mira2', 'mira', 2, ['library', 'bench_n', 'bridge'], [
    ['mira', 'surprised', 'Oh! You\'re real. Sorry, I was halfway through a shipwreck.'],
    ['mira', 'happy', 'Do you read, {name}? You have a reading sort of face. Thoughtful round the eyebrows.'],
    ['you', '', 'I read Hazel\'s letter about forty times.'],
    ['mira', 'happy', 'Then you\'re a reader. Forty times is how you know a thing is good.'],
  ]),
  S('mira4', 'mira', 4, ['library', 'bench_n', 'bridge'], [
    ['mira', 'neutral', 'Hazel had a library card. Card number one. She never returned a single book.'],
    ['mira', 'happy', 'I found them all in a box last spring with a note: "Sorry. Was busy living."'],
    ['mira', 'shy', 'I think about that note a lot. I spend so much time reading about lives.'],
    ['you', '', 'Maybe you could come live a little on the farm sometime.'],
    ['mira', 'surprised', 'Was that an invitation? I\'m writing that down.'],
  ]),
  S('mira6', 'mira', 6, ['library', 'bench_n', 'bridge'], [
    ['mira', 'shy', 'I\'ve been writing something. Not reading. Writing. Nobody knows.'],
    ['mira', 'shy', 'It\'s about a farmer who comes to a little valley and makes the whole town brighter.'],
    ['mira', 'surprised', 'It\'s not about you! It\'s. It\'s a little about you.'],
    ['you', '', 'Can I read it?'],
    ['mira', 'happy', 'When it\'s finished. You\'ll be the first. Card number one.'],
  ]),
  S('mira8', 'mira', 8, ['library', 'bench_n', 'bridge'], [
    ['mira', 'shy', 'In every story I love, there\'s a page where someone finally says the thing.'],
    ['mira', 'shy', 'I always skip ahead to it. I\'m trying not to skip ahead now.'],
    ['mira', 'surprised', '{name}, would you go steady with me? That\'s the thing. I said it.'],
  ], { steady: true, yes: [
    ['mira', 'happy', 'This is my favourite page.'],
    ['mira', 'shy', 'Don\'t turn it yet.'],
  ], no: [
    ['mira', 'sad', 'That\'s a good ending too. A true one. Thank you for being honest with me.'],
  ] }),

  // Theo, the teasing fisherman
  S('theo2', 'theo', 2, ['dock_w', 'riverbank_w'], [
    ['theo', 'happy', 'Farmer! Sit. Hold the rod. No, you\'re holding it like a broom.'],
    ['theo', 'surprised', 'You\'ve got one! Pull! Pull!'],
    ['theo', 'happy', 'It\'s a boot. Beginner\'s luck. I\'m telling everyone you caught a pike.'],
  ]),
  S('theo4', 'theo', 4, ['dock_w', 'riverbank_w'], [
    ['theo', 'neutral', 'My mum fished this dock every morning. Caught nothing, mostly. Loved it anyway.'],
    ['theo', 'sad', 'She\'s down south now. Bad knees. She writes and asks if the river\'s still lazy.'],
    ['you', '', 'Tell her it is. And that you\'re still here every morning.'],
    ['theo', 'happy', 'I will. I\'ll tell her about you, too. She\'ll want to know who\'s stealing my bait.'],
  ]),
  S('theo6', 'theo', 6, ['dock_w', 'riverbank_w'], [
    ['theo', 'happy', 'Close your eyes. Hold out your hands. No peeking.'],
    ['theo', 'happy', 'A fishing float. Painted it myself. Red and white, like yours truly.'],
    ['theo', 'shy', 'I\'ve never given anyone my lucky colours before. Don\'t make it a whole thing.'],
    ['you', '', 'It\'s a whole thing.'],
    ['theo', 'happy', 'Ugh. Fine. It\'s a whole thing.'],
  ]),
  S('theo8', 'theo', 8, ['dock_w', 'riverbank_w'], [
    ['theo', 'neutral', 'I tell big stories. You know that. This one\'s small. It\'s true, though.'],
    ['theo', 'shy', 'Best part of every day is when you walk down that bank and I pretend I didn\'t see you coming.'],
    ['theo', 'surprised', 'So. Want to go steady? With me? The fish say yes. Fish are very wise.'],
  ], { steady: true, yes: [
    ['theo', 'surprised', 'Wait, really? I had a whole speech for if you said no.'],
    ['theo', 'happy', 'Forget the speech.'],
  ], no: [
    ['theo', 'sad', 'Ha. Well. The fish were wrong. First time for everything. We\'re good, farmer. Promise.'],
  ] }),

  // June, the loud and warm rancher
  S('june2', 'june', 2, ['ranch_paddock', 'ranch_porch', 'noticeboard'], [
    ['june', 'happy', '{name}! Grab a bucket! Buttercup won\'t eat unless somebody tells her she\'s pretty!'],
    ['you', '', 'You\'re very pretty, Buttercup.'],
    ['june', 'happy', 'Look at that! She likes you! That cow hates everybody! Including me!'],
  ]),
  S('june4', 'june', 4, ['ranch_paddock', 'ranch_porch', 'noticeboard'], [
    ['june', 'neutral', 'Hazel helped me buy this place, you know. Lent me the money when the bank laughed.'],
    ['june', 'sad', 'I paid her back the week before she passed. She tore up the receipt. Said it was a gift all along.'],
    ['june', 'happy', 'So every animal on this ranch is a little bit hers. And now a little bit yours.'],
  ]),
  S('june6', 'june', 6, ['ranch_paddock', 'ranch_porch', 'noticeboard'], [
    ['june', 'happy', 'Sit on the fence with me. Best seat in the valley. Watch the hens fight over nothing.'],
    ['june', 'shy', 'I don\'t usually sit still this long. Something about you makes the day slow down.'],
    ['you', '', 'Is that good?'],
    ['june', 'happy', 'It\'s the best thing that\'s happened to me since the new tractor!'],
  ]),
  S('june8', 'june', 8, ['ranch_paddock', 'ranch_porch', 'noticeboard'], [
    ['june', 'neutral', 'Alright, I\'m gonna say this loud because that\'s the only way I know how.'],
    ['june', 'shy', 'I like you. A LOT. More than Buttercup. Don\'t tell Buttercup.'],
    ['june', 'surprised', 'Go steady with me, {name}! ...Please! There, I said please!'],
  ], { steady: true, yes: [
    ['june', 'happy', 'YES? Yes! Ha!'],
    ['june', 'shy', 'Okay. Okay. Quiet now. Come here.'],
  ], no: [
    ['june', 'sad', 'Well, shoot. That\'s okay. You\'re still family out here. Buttercup would never forgive me otherwise.'],
  ] }),

  // Silas, the travelling musician
  S('silas2', 'silas', 2, ['fountain_e', 'bridge', 'cafe'], [
    ['silas', 'neutral', 'Request?'],
    ['you', '', 'Something from wherever you were last.'],
    ['silas', 'happy', 'A harbour town. All the songs there are about leaving. Here.'],
    ['silas', 'neutral', 'Funny. It sounds different played here. Less like leaving.'],
  ]),
  S('silas4', 'silas', 4, ['fountain_e', 'bridge', 'cafe'], [
    ['silas', 'neutral', 'I\'ve been to a hundred towns. I never learned anyone\'s name. Easier to go.'],
    ['silas', 'sad', 'I know yours, though. And Mrs. Tibbs\'s. And the fox on your farm. Bramble.'],
    ['you', '', 'Sounds like you\'re staying.'],
    ['silas', 'shy', 'Sounds like it. Don\'t tell my fiddle. It gets restless.'],
  ]),
  S('silas6', 'silas', 6, ['fountain_e', 'bridge', 'cafe'], [
    ['silas', 'shy', 'I wrote a song. First one in years that isn\'t about a road.'],
    ['silas', 'shy', 'It\'s about a farm at the edge of a valley, and someone who lights the lamp in the window.'],
    ['you', '', 'Play it for me?'],
    ['silas', 'happy', 'Every evening, if you\'ll come and listen.'],
  ]),
  S('silas8', 'silas', 8, ['fountain_e', 'bridge', 'cafe'], [
    ['silas', 'neutral', 'I always kept my bag packed. Under the bed. Ready.'],
    ['silas', 'shy', 'I unpacked it last night. All of it. Because of you.'],
    ['silas', 'surprised', '{name}, will you go steady with me? I\'d like to stay somewhere. With someone.'],
  ], { steady: true, yes: [
    ['silas', 'happy', 'Then I\'m home.'],
    ['silas', 'shy', 'Close your eyes.'],
  ], no: [
    ['silas', 'sad', 'I understand. I\'ll stay anyway, I think. The valley got under my skin. You did too, a little.'],
  ] }),

  // Amara, the warm potter
  S('amara2', 'amara', 2, ['pottery', 'riverbank_e'], [
    ['amara', 'happy', 'Come here, put your hands on the clay. Don\'t squeeze! Like holding a bird.'],
    ['amara', 'surprised', 'Oh, it\'s going lopsided. Oh, it\'s going very lopsided.'],
    ['amara', 'happy', 'It\'s perfect. We\'ll call it a vase. A brave vase.'],
  ]),
  S('amara4', 'amara', 4, ['pottery', 'riverbank_e'], [
    ['amara', 'neutral', 'My grandmother taught me on the other side of the sea. Same river mud, she always said. All rivers are cousins.'],
    ['amara', 'sad', 'I miss her hands. They were always grey with clay, like mine.'],
    ['you', '', 'Then she\'s still here. In every jug.'],
    ['amara', 'happy', 'Now you\'ve made me cry on a pot. That\'s glaze ruined. I don\'t mind.'],
  ]),
  S('amara6', 'amara', 6, ['pottery', 'riverbank_e'], [
    ['amara', 'shy', 'I made a mug. Your mug. Look, a little turnip on it. And your initial underneath.'],
    ['amara', 'happy', 'Only two people in the valley have a mug with their initial. Hazel had the other.'],
    ['you', '', 'I\'ll drink everything out of it.'],
    ['amara', 'happy', 'Even soup? Good. Correct answer.'],
  ]),
  S('amara8', 'amara', 8, ['pottery', 'riverbank_e'], [
    ['amara', 'neutral', 'Clay tells you when it\'s ready. You feel it. You stop forcing it.'],
    ['amara', 'shy', 'I feel it with you. I\'m done pretending I don\'t.'],
    ['amara', 'surprised', 'Go steady with me, {name}? I promise not to get clay on you. Much.'],
  ], { steady: true, yes: [
    ['amara', 'happy', 'There\'s clay on my cheek, isn\'t there. Don\'t answer that.'],
    ['amara', 'shy', 'Come here anyway.'],
  ], no: [
    ['amara', 'sad', 'Ah. Well, the clay\'s not always ready either. We\'re still friends, my lovely. Always.'],
  ] }),

  // Priya, the bright weaver
  S('priya2', 'priya', 2, ['weaving', 'square_e'], [
    ['priya', 'happy', 'Stand still! I\'m matching you to a thread. Ochre? No. Moss? Closer. Oh! Sunset rose!'],
    ['you', '', 'Is that good?'],
    ['priya', 'happy', 'It\'s the best colour in the shop and I\'ve been saving it for somebody. Sorry. I\'m excited.'],
  ]),
  S('priya4', 'priya', 4, ['weaving', 'square_e'], [
    ['priya', 'neutral', 'Every thread in the window was spun by somebody here. Hazel spun the yellow, did you know?'],
    ['priya', 'sad', 'There\'s one skein left. I can\'t bring myself to use it.'],
    ['you', '', 'Maybe it\'s waiting for the right thing.'],
    ['priya', 'happy', 'Maybe it\'s waiting for you to tell me what. Think about it.'],
  ]),
  S('priya6', 'priya', 6, ['weaving', 'square_e'], [
    ['priya', 'shy', 'I finished it. Your scarf. Sunset rose, and one stripe of Hazel\'s yellow, right in the middle.'],
    ['priya', 'shy', 'I\'ve been measuring you with my eyes for weeks. Sorry. That sounds strange.'],
    ['you', '', 'It\'s perfect. I\'ll wear it all winter.'],
    ['priya', 'happy', 'And spring! And summer! It\'s a light weave! Sorry. Thank you.'],
  ]),
  S('priya8', 'priya', 8, ['weaving', 'square_e'], [
    ['priya', 'neutral', 'You know how two threads twist and become stronger together? That\'s all yarn is, really.'],
    ['priya', 'shy', 'I\'ve been thinking we\'d make a very good yarn. You and me. Sorry, that was a weaving metaphor.'],
    ['priya', 'surprised', 'Will you go steady with me, {name}?'],
  ], { steady: true, yes: [
    ['priya', 'happy', 'Yes! Oh! I\'m not even going to apologise for this.'],
    ['priya', 'shy', 'Come here.'],
  ], no: [
    ['priya', 'sad', 'Oh. That\'s okay! You keep the scarf, I insist. Every colour I gave you still suits you.'],
  ] }),

  // Hana, the calm tea house keeper
  S('hana2', 'hana', 2, ['teahouse', 'bonsai'], [
    ['hana', 'neutral', 'Sit. Don\'t talk yet. Watch the steam.'],
    ['hana', 'neutral', '...'],
    ['hana', 'happy', 'Most people can\'t wait that long. You could. Your tea is ready.'],
  ]),
  S('hana4', 'hana', 4, ['teahouse', 'bonsai'], [
    ['hana', 'neutral', 'This juniper is ninety years old. My grandfather shaped it. Then my mother. Now me.'],
    ['hana', 'sad', 'Some days I worry I\'m only keeping it alive, not letting it grow.'],
    ['you', '', 'It looks like it\'s growing to me. So do you.'],
    ['hana', 'happy', 'Hm. You\'re observant. That\'s dangerous. I like it.'],
  ]),
  S('hana6', 'hana', 6, ['teahouse', 'bonsai'], [
    ['hana', 'shy', 'I set out a second cup this morning before I knew I was doing it. It was for you.'],
    ['hana', 'neutral', 'I have never done that. I am not a second cup sort of person.'],
    ['you', '', 'I\'ll come every morning, then.'],
    ['hana', 'happy', 'Good. Then I\'ll stop pretending I\'m surprised when you do.'],
  ]),
  S('hana8', 'hana', 8, ['teahouse', 'bonsai'], [
    ['hana', 'neutral', 'Good things take time. I have taken my time.'],
    ['hana', 'shy', 'I would like to go steady with you, {name}. I have thought about it the way I think about the juniper. Carefully.'],
    ['hana', 'surprised', 'You may take your time answering. A little time.'],
  ], { steady: true, yes: [
    ['hana', 'happy', 'Then let the tea go cold.'],
    ['hana', 'shy', 'Just this once.'],
  ], no: [
    ['hana', 'sad', 'Thank you for not making me wait. The second cup is still yours, as a friend.'],
  ] }),

  // Thank you scenes at 5 hearts for everyone else
  S('mayor5', 'mayor', 5, null, [['mayor', 'happy', 'Farmer! {name}! I remembered! I wrote it on my hand. Thank you for bringing the old place back. The whole valley is brighter.']]),
  S('pip5', 'pip', 5, null, [['pip', 'happy', 'Poppy and I made you a sign for the farm! It says WELCOME. Well, it says WELCOM, we ran out of board. Thank you for being our best customer!']]),
  S('poppy5', 'poppy', 5, null, [['poppy', 'happy', 'You\'re our best customer and the only one who laughs at Pip\'s jokes. I added a free seed to your account. Don\'t tell Pip, he\'ll want one too.']]),
  S('fennick5', 'fennick', 5, null, [['fennick', 'happy', 'Hmph. Built your grandma a gate once. Built you one now. Leans a little. Like me. Thank you for the company, young one.']]),
  S('ines5', 'ines', 5, null, [['ines', 'happy', 'Doctor\'s orders: keep doing whatever you\'re doing. Half the town is eating your vegetables and I\'ve never seen them healthier. Thank you.']]),
  S('tibbs5', 'tibbs', 5, null, [['tibbs', 'happy', 'Come here, love. There\'s a slice of pie with your name on it, every day, forever. Hazel had the same arrangement. Don\'t argue.']]),
  S('wren5', 'wren', 5, null, [['wren', 'happy', 'I made you a treasure map! It\'s of your own farm. The X is Bramble. He\'s the treasure. You\'re my best friend who\'s a grown up!']]),
  S('ollie5', 'ollie', 5, null, [['ollie', 'happy', 'No post for you today! Except this. I wrote it myself. It says thank you. Must dash!']]),
  S('clementine5', 'clementine', 5, null, [['clementine', 'happy', 'I knitted you mittens, dear. Hazel\'s pattern. She\'d have liked to see them on you. She\'d have liked you very much.']]),
  S('benji5', 'benji', 5, null, [['benji', 'happy', 'A loaf, with a turnip pressed into the crust. Your turnips. Best bread I\'ve made all year, and that\'s thanks to you.']]),
  S('gull5', 'gull', 5, null, [['gull', 'happy', 'Aye, landlubber. Here. My old compass. Points north mostly, and home always. You\'ve earned it.']]),
  S('lottie5', 'lottie', 5, null, [['lottie', 'happy', 'The children voted. You\'re their favourite grown up after Captain Gull. Here\'s a drawing of your farm. The cow is a horse. Thank you.']]),
  S('hugo5', 'hugo', 5, null, [['hugo', 'happy', 'My bees found your flowers. The honey this year tastes of your farm. Here is the first jar. Thank you, friend.']]),
  S('jed5', 'jed', 5, null, [['jed', 'happy', 'Fixed your fence while you weren\'t looking. Don\'t make a fuss. Thanks for being a good neighbour.']]),
  S('marigold5', 'marigold', 5, null, [['marigold', 'happy', 'A flower given means more than a flower kept. So here: a whole bunch, for you. You\'ve been the best neighbour my stall ever had.']]),
];

/** The scene to play now, if any: right person, enough hearts, right place, not seen.
 *  A steady proposal declined with "Not now" can be offered again after a week. */
export function sceneFor(save, who, at) {
  const seen = new Set(save.scenesSeen ?? []);
  const hearts = Math.floor((save.hearts?.[who] ?? 0) / 100);
  const declinedAt = save.steadyDeclined?.[who];
  const cooled = declinedAt === undefined || dayIndex(save) - declinedAt >= 7;
  return SCENES.find((s) => s.who === who && hearts >= s.hearts && !seen.has(s.id)
    && (!s.at || s.at.includes(at))
    && (!s.steady || (!save.steady && cooled))) ?? null;
}
