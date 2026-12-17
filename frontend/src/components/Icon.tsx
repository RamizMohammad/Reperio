import {
  Armchair, AudioWaveform, BatteryWarning, Bike, Box, Brush, Car, CircleDot, Cog, Cpu, Drill, Droplet, Droplets,
  Eraser, Factory, Flashlight, FlaskConical, Gauge, Glasses, Hand, Inbox, Laptop, Link, MemoryStick, Package,
  Pickaxe, Plug, Power, Radio, Ruler, Smartphone, Square, Thermometer, TriangleAlert, Utensils, WashingMachine,
  Wind, Wrench, Zap, type LucideIcon, type LucideProps,
} from "lucide-react";

// Content stores icon names as strings; only icons listed here are bundled.
const ICONS: Record<string, LucideIcon> = {
  armchair: Armchair, "audio-waveform": AudioWaveform, "battery-warning": BatteryWarning, bike: Bike, box: Box,
  brush: Brush, car: Car, "circle-dot": CircleDot, cog: Cog, cpu: Cpu, drill: Drill, droplet: Droplet,
  droplets: Droplets, eraser: Eraser, factory: Factory, flashlight: Flashlight, flask: FlaskConical, gauge: Gauge,
  glasses: Glasses, hand: Hand, laptop: Laptop, link: Link, "memory-stick": MemoryStick, package: Package,
  pick: Pickaxe, plug: Plug, power: Power, radio: Radio, ruler: Ruler, screwdriver: Wrench, smartphone: Smartphone,
  square: Square, thermometer: Thermometer, tray: Inbox, utensils: Utensils, "washing-machine": WashingMachine,
  wind: Wind, wrench: Wrench, zap: Zap, alert: TriangleAlert,
};

export const iconNames = Object.keys(ICONS).sort();

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Box;
  return <C aria-hidden="true" {...props} />;
}
