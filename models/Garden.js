import mongoose from 'mongoose';

const plotSchema = new mongoose.Schema(
  {
    slot: { type: Number, required: true },
    cropId: { type: String, required: true },
    plantedAt: { type: Number, required: true },
    readyAt: { type: Number, required: true },
    weightKg: { type: Number, required: true },
    sizeLabel: { type: String, default: 'Normal' },
    variant: { type: String, default: 'normal' }, // normal | gold | rainbow
    mutations: { type: [String], default: [] },
    watered: { type: Boolean, default: false },
    sprinkled: { type: Boolean, default: false },
    harvestsLeft: { type: Number, default: 1 },
  },
  { _id: false }
);

const fruitSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    cropId: { type: String, required: true },
    name: { type: String, required: true },
    emoji: { type: String, default: '🌿' },
    weightKg: { type: Number, required: true },
    sizeLabel: { type: String, default: 'Normal' },
    variant: { type: String, default: 'normal' },
    mutations: { type: [String], default: [] },
    value: { type: Number, required: true },
    favorite: { type: Boolean, default: false },
    harvestedAt: { type: Number, default: () => Date.now() },
  },
  { _id: false }
);

const petSchema = new mongoose.Schema(
  {
    speciesId: { type: String, required: true },
    speciesName: { type: String, required: true },
    rarity: { type: String, default: 'Common' },
    name: { type: String, required: true },
    emoji: { type: String, default: '🐾' },
    bio: { type: String, default: '' },
    level: { type: Number, default: 1, min: 1 },
    xp: { type: Number, default: 0, min: 0 },
    bond: { type: Number, default: 10, min: 0, max: 100 },
    hunger: { type: Number, default: 100, min: 0, max: 100 },
    hp: { type: Number, default: 100, min: 1 },
    atk: { type: Number, default: 15, min: 1 },
    def: { type: Number, default: 10, min: 1 },
    spd: { type: Number, default: 10, min: 1 },
    upgrades: {
      hp: { type: Number, default: 0 },
      atk: { type: Number, default: 0 },
      def: { type: Number, default: 0 },
      spd: { type: Number, default: 0 },
    },
    wins: { type: Number, default: 0, min: 0 },
    losses: { type: Number, default: 0, min: 0 },
    hatchedAt: { type: Number, default: () => Date.now() },
    lastTrainedAt: { type: Number, default: 0 },
    lastPlayedAt: { type: Number, default: 0 },
  },
  { _id: false }
);

const gardenSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    maxPlots: { type: Number, default: 6, min: 1, max: 12 },
    nextFruitId: { type: Number, default: 1 },
    seeds: { type: mongoose.Schema.Types.Mixed, default: {} },
    gear: {
      wateringcan: { type: Number, default: 0 },
      sprinkler: { type: Number, default: 0 },
    },
    plots: { type: [plotSchema], default: [] },
    crate: { type: [fruitSchema], default: [] },
    stats: {
      totalSold: { type: Number, default: 0 },
      totalHarvested: { type: Number, default: 0 },
      heaviestKg: { type: Number, default: 0 },
      heaviestName: { type: String, default: '' },
      petHatches: { type: Number, default: 0 },
    },
    pet: { type: petSchema, default: null },
  },
  { timestamps: true }
);

export default mongoose.models.Garden || mongoose.model('Garden', gardenSchema);
