// Placeholder barks: rewrite freely. {crop} is replaced with the crop's name.
// A line must hint at the taste without saying it outright.
import type { Species, Taste } from './sim';

export const LINES: Record<Species, Record<Taste, string[]>> = {
  pig: {
    likes: ['*sniff sniff* Ooh, what is that smell?', 'I could just... taste one. For quality.'],
    dislikes: ['Ugh, {crop} again? My snout hurts.', 'I am NOT rolling in this.'],
    wontEat: ['Fine. It is just work.', 'Dirt is dirt. I will dig.'],
  },
  sheep: {
    likes: ['Baa... the leaves look so soft...', 'Just a nibble would not hurt, right?'],
    dislikes: ['This patch is all prickly. Baa.', 'My wool gets stuck in the {crop}.'],
    wontEat: ['Quiet field. Good field.', 'I will count the rows. And then count them again.'],
  },
  horse: {
    likes: ['*ears perk up* Is that {crop}? Really?', 'I work faster with a snack in sight.'],
    dislikes: ['*snort* Too low to the ground for me.', 'I was born to run, not to weed {crop}.'],
    wontEat: ['Steady pull, steady work.', 'Point me at the rows.'],
  },
  cow: {
    likes: ['Mooo. That smells like lunch.', 'I will guard the {crop}. Very closely. With my mouth.'],
    dislikes: ['Moo... the flies love this field.', 'Too much bending for a cow.'],
    wontEat: ['Moo. Work is work.', 'I will chew grass and pick {crop}. Separately.'],
  },
  goat: {
    likes: ['Meh-eh-eh! That looks delicious.', 'I eat tin cans. Imagine what I do to {crop}.'],
    dislikes: ['Meh. Even I have standards.', 'Not my favourite. I will still work.'],
    wontEat: ['Meh-eh. I could eat it. I will not.', 'Chewing my bandana instead.'],
  },
  donkey: {
    likes: ['Hee-haw... is that {crop}? Hmm.', 'Slowly... very slowly... towards the {crop}.'],
    dislikes: ['Hee... no. Not this field.', 'I will stand here. Forever. Unhappily.'],
    wontEat: ['Same field as yesterday? Good.', 'Hee-haw. I like a routine.'],
  },
  rabbit: {
    likes: ['*nose twitch twitch* Ooh!', 'Just one bite. Or twelve.'],
    dislikes: ['*thump thump* Nope.', 'Too tall, too scary, too {crop}.'],
    wontEat: ['*hop* I will dig neat little rows.', 'Tiny paws, big work.'],
  },
};

export const FRIEND_LINE = '{a} works happily next to {b}.';
export const RIVAL_LINE = '{a} keeps glaring at {b}.';

export const ARRIVAL_LINE = '{name} the {species} moved into the barn. Who knows what they like?';
