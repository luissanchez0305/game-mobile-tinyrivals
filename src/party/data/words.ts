/** Find the Spy: the spy sees the topic, everyone else also sees one word of it. */
export const TOPICS: readonly { name: string; words: readonly string[] }[] = [
  { name: 'Food', words: ['Pizza', 'Sushi', 'Taco', 'Pancake', 'Soup', 'Hamburger', 'Salad', 'Popcorn', 'Omelette', 'Sandwich', 'Spaghetti', 'Cheese'] },
  { name: 'Animals', words: ['Elephant', 'Penguin', 'Shark', 'Butterfly', 'Horse', 'Owl', 'Octopus', 'Kangaroo', 'Snake', 'Rabbit', 'Crocodile', 'Bee'] },
  { name: 'Places', words: ['Beach', 'Airport', 'Library', 'Hospital', 'Cinema', 'Supermarket', 'Zoo', 'Castle', 'Desert', 'Museum', 'Gym', 'Farm'] },
  { name: 'Jobs', words: ['Doctor', 'Pilot', 'Chef', 'Teacher', 'Firefighter', 'Farmer', 'Dentist', 'Painter', 'Judge', 'Astronaut', 'Mechanic', 'Barber'] },
  { name: 'Sports', words: ['Football', 'Tennis', 'Swimming', 'Boxing', 'Golf', 'Surfing', 'Basketball', 'Skiing', 'Cycling', 'Baseball', 'Karate', 'Bowling'] },
  { name: 'Things at home', words: ['Sofa', 'Fridge', 'Mirror', 'Pillow', 'Lamp', 'Clock', 'Toaster', 'Shower', 'Curtain', 'Broom', 'Carpet', 'Oven'] },
  { name: 'Transport', words: ['Bicycle', 'Submarine', 'Helicopter', 'Bus', 'Train', 'Motorbike', 'Taxi', 'Sailboat', 'Rocket', 'Tractor', 'Ambulance', 'Skateboard'] },
  { name: 'Music', words: ['Guitar', 'Piano', 'Drums', 'Violin', 'Trumpet', 'Microphone', 'Flute', 'Concert', 'Headphones', 'Choir', 'Radio', 'Harp'] },
  { name: 'Weather and nature', words: ['Rainbow', 'Volcano', 'Snow', 'Thunder', 'River', 'Forest', 'Island', 'Moon', 'Waterfall', 'Cloud', 'Mountain', 'Tornado'] },
  { name: 'Party', words: ['Balloon', 'Cake', 'Dancing', 'Present', 'Candle', 'Fireworks', 'Costume', 'Invitation', 'Karaoke', 'Confetti', 'Photo', 'Piñata'] },
];

/** Sketch & Guess: things most people can both draw and name. */
export const SKETCH_WORDS: readonly string[] = [
  'apple', 'banana', 'pizza', 'ice cream', 'cake', 'carrot', 'cheese', 'egg', 'hamburger', 'watermelon', 'pineapple', 'mushroom', 'popcorn', 'cherry', 'sandwich',
  'cat', 'dog', 'fish', 'snail', 'spider', 'elephant', 'giraffe', 'penguin', 'butterfly', 'turtle', 'octopus', 'shark', 'rabbit', 'snake', 'owl', 'crab', 'bee', 'whale', 'duck', 'horse', 'pig',
  'sun', 'moon', 'star', 'cloud', 'rainbow', 'lightning', 'snowman', 'volcano', 'island', 'mountain', 'tree', 'flower', 'cactus', 'leaf', 'fire', 'beach', 'river',
  'house', 'castle', 'bridge', 'tent', 'ladder', 'door', 'window', 'bed', 'chair', 'table', 'lamp', 'clock', 'key', 'mirror', 'umbrella', 'scissors', 'hammer', 'candle', 'broom', 'toothbrush', 'pillow',
  'car', 'bicycle', 'train', 'airplane', 'boat', 'rocket', 'helicopter', 'tractor', 'traffic light', 'anchor', 'wheel', 'hot air balloon',
  'glasses', 'hat', 'shoe', 'sock', 'crown', 'ring', 'backpack', 'necklace', 'mustache', 'skeleton', 'hand', 'eye', 'tooth', 'nose',
  'robot', 'ghost', 'mermaid', 'dragon', 'pirate', 'witch', 'alien', 'treasure', 'sword', 'magnet', 'telescope', 'camera', 'guitar', 'drum', 'piano', 'balloon', 'kite', 'football', 'medal', 'dice', 'book', 'pencil', 'envelope', 'light bulb', 'fishing', 'sleeping', 'dancing', 'crying', 'swimming', 'spider web', 'bird nest', 'sand castle',
];
