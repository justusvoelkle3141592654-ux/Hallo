// Third-party assets bundled with the game (shown on the credits screen).
// Only facts taken from the license files and download pages are listed here.

const POLYFORK = [
  ['Apple Tree', 'apple-tree-ef0ba0'],
  ['Backyard Doghouse', 'backyard-doghouse-50a492'],
  ['Backyard Trampoline', 'backyard-trampoline-2779ec'],
  ['Berry Bush', 'berry-bush-ee4812'],
  ['Birdhouse Post', 'birdhouse-post-66d6c1'],
  ['Cardboard Delivery Box', 'cardboard-delivery-box-59cc68'],
  ['Cemetery Lantern Post', 'cemetery-lantern-post-fed352'],
  ['Cherry Blossom Tree', 'cherry-blossom-tree-3f7ab7'],
  ['Cushion', 'cushion-121479'],
  ['Dandelion', 'dandelion-ff19ee'],
  ['Glowing Bonnet Mushroom', 'glowing-bonnet-mushroom-13f518'],
  ['Gold Coin', 'gold-coin-29afc1'],
  ['Hot Air Balloon', 'hot-air-balloon-a2a511'],
  ["Jack-o'-Lantern", 'jack-o-lantern-0b1ddb'],
  ['Maple Tree', 'maple-tree-65fa12'],
  ['Milk Churn', 'milk-churn-895735'],
  ['Mushroom', 'mushroom-679e55'],
  ['Mushroom Cluster', 'mushroom-cluster-18dc1d'],
  ['Pine Tree', 'pine-tree-3ea075'],
  ['Plum Tree', 'plum-tree-565179'],
  ['Pumpkin', 'pumpkin-5f977e'],
  ['Round Bush', 'round-bush-cd2ac0'],
  ['Street Lamp', 'street-lamp-136745'],
  ['Sunflower', 'sunflower-80ce15'],
  ['Tree Stump', 'tree-stump-00f3bf'],
  ['Wildflower', 'wildflower-68d3a1'],
  ['Wooden Fence Section', 'wooden-fence-section-d72055'],
  ['Woven Storage Basket', 'woven-storage-basket-983d80'],
];

export const MODEL_CREDITS = [
  {
    title: 'Platformer Kit (4.1)',
    author: 'Kenney',
    url: 'https://www.kenney.nl',
    license: 'CC0 1.0',
    note: 'Blöcke, Pflanzen, Bäume, Münzen, Federn, Fahnen und weitere Bauteile',
  },
  {
    title: 'Cube Pets (1.0)',
    author: 'Kenney',
    url: 'https://www.kenney.nl',
    license: 'CC0 1.0',
    note: 'Würfel-Tiere (Katze, Hund, Fisch, Vogel, Küken)',
  },
  {
    title: 'Animated Animales Low Poly (Animal Pack Vol.2)',
    author: 'Quaternius',
    url: 'https://opengameart.org/content/animated-animales-low-poly',
    license: 'CC0 1.0',
    note: 'Katze und Hund; für das Spiel von FBX nach GLB umgewandelt, Farben werden im Spiel gesetzt',
  },
  ...POLYFORK.map(([name, slug]) => ({
    title: name,
    author: 'Polyfork',
    url: `https://polyfork.dev/asset/${slug}`,
    license: 'CC BY 4.0',
    note: slug === 'gold-coin-29afc1'
      ? 'im Spiel skaliert, mit eigenem Material-Stil dargestellt, als Wunder-Münze lila eingefärbt'
      : 'im Spiel skaliert und mit eigenem Material-Stil dargestellt',
  })),
];
