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
};

export const FRIEND_LINE = '{a} works happily next to {b}.';
export const RIVAL_LINE = '{a} keeps glaring at {b}.';

export const ARRIVAL_LINE = '{name} the {species} moved into the barn. Who knows what they like?';
