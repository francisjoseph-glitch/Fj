/**
 * Tally's own guided routines. Each step is timed; the activity sets how energy is estimated
 * when the workout is logged.
 */
export interface WorkoutStep {
  name: string;
  seconds: number;
  cue: string;
  rest?: boolean;
}

export interface Workout {
  id: string;
  name: string;
  level: 'Beginner' | 'Intermediate';
  focus: string;
  activityId: string;
  blurb: string;
  steps: WorkoutStep[];
}

const rest = (seconds: number, cue = 'Breathe, shake it out, get ready for the next one.'): WorkoutStep => ({ name: 'Rest', seconds, cue, rest: true });

function rounds(n: number, block: WorkoutStep[], between: WorkoutStep): WorkoutStep[] {
  return Array.from({ length: n }, (_, i) => (i < n - 1 ? [...block, between] : block)).flat();
}

export const WORKOUTS: Workout[] = [
  {
    id: 'bodyweight-20',
    name: '20-minute bodyweight circuit',
    level: 'Intermediate',
    focus: 'Full body',
    activityId: 'circuit',
    blurb: 'No equipment. Three rounds of five moves, 40 seconds on and 20 off.',
    steps: [
      { name: 'Warm up: march and arm circles', seconds: 120, cue: 'March on the spot, swing your arms, roll your shoulders.' },
      ...rounds(
        3,
        [
          { name: 'Squats', seconds: 40, cue: 'Feet shoulder width, sit back, chest up, knees track over toes.' },
          rest(20),
          { name: 'Push-ups (knees are fine)', seconds: 40, cue: 'Hands under shoulders, body in a straight line, lower with control.' },
          rest(20),
          { name: 'Reverse lunges', seconds: 40, cue: 'Step back, lower the back knee towards the floor, alternate legs.' },
          rest(20),
          { name: 'Mountain climbers', seconds: 40, cue: 'Plank position, drive the knees in one at a time at a steady pace.' },
          rest(20),
          { name: 'Plank', seconds: 40, cue: 'Forearms down, squeeze your glutes, don’t let the hips sag.' },
        ],
        rest(60, 'Round done. Have a drink of water.'),
      ),
      { name: 'Cool down: easy stretch', seconds: 120, cue: 'Stretch your quads, hamstrings and chest. Slow breathing.' },
    ],
  },
  {
    id: 'beginner-strength',
    name: 'Beginner full-body strength',
    level: 'Beginner',
    focus: 'Strength',
    activityId: 'weights',
    blurb: 'Slow, controlled moves to build a base. A chair and a wall are all you need.',
    steps: [
      { name: 'Warm up: walk on the spot', seconds: 120, cue: 'Easy pace, let your heart rate come up gently.' },
      ...rounds(
        2,
        [
          { name: 'Sit to stand from a chair', seconds: 45, cue: 'Stand up without using your hands, sit down slowly.' },
          rest(30),
          { name: 'Wall push-ups', seconds: 45, cue: 'Hands on the wall at chest height, bend the elbows, push away.' },
          rest(30),
          { name: 'Glute bridges', seconds: 45, cue: 'Lie on your back, knees bent, lift the hips and squeeze, lower slowly.' },
          rest(30),
          { name: 'Standing calf raises', seconds: 45, cue: 'Hold the chair for balance, rise onto your toes, lower slowly.' },
          rest(30),
          { name: 'Dead bug', seconds: 45, cue: 'On your back, extend opposite arm and leg while keeping your lower back down.' },
        ],
        rest(60, 'Halfway. Take your time.'),
      ),
      { name: 'Cool down: stretch', seconds: 120, cue: 'Gentle stretches for legs, hips and shoulders.' },
    ],
  },
  {
    id: 'walk-intervals',
    name: 'Lunch-break walk intervals',
    level: 'Beginner',
    focus: 'Cardio',
    activityId: 'walk-brisk',
    blurb: '25 minutes of easy and brisk walking. Good on a footpath or a treadmill.',
    steps: [
      { name: 'Easy walk', seconds: 300, cue: 'Comfortable pace to warm up.' },
      ...rounds(
        5,
        [
          { name: 'Brisk walk', seconds: 120, cue: 'Walk like you’re running late. You can talk, but not sing.' },
          { name: 'Easy walk', seconds: 60, cue: 'Ease off and let your breathing settle.' },
        ],
        { name: 'Easy walk', seconds: 0, cue: '' },
      ).filter((s) => s.seconds > 0),
      { name: 'Easy walk to finish', seconds: 300, cue: 'Slow it down and cool off.' },
    ],
  },
  {
    id: 'jog-walk',
    name: 'First run: jog and walk',
    level: 'Beginner',
    focus: 'Cardio',
    activityId: 'jog-walk',
    blurb: 'One minute of jogging, two of walking, eight times. A gentle start to running.',
    steps: [
      { name: 'Brisk walk warm up', seconds: 300, cue: 'Walk briskly and swing your arms.' },
      ...rounds(
        8,
        [
          { name: 'Jog', seconds: 60, cue: 'Slow and relaxed. Short steps, land softly.' },
          { name: 'Walk', seconds: 120, cue: 'Walk and recover. You’re doing well.' },
        ],
        { name: 'Walk', seconds: 0, cue: '' },
      ).filter((s) => s.seconds > 0),
      { name: 'Cool down walk', seconds: 300, cue: 'Easy walk and let your heart rate come down.' },
    ],
  },
  {
    id: 'core-mobility',
    name: 'Core and mobility, 15 minutes',
    level: 'Beginner',
    focus: 'Core',
    activityId: 'pilates',
    blurb: 'Floor-based core work and stretches. Use a mat or a towel.',
    steps: [
      { name: 'Cat and cow', seconds: 60, cue: 'On hands and knees, round the back then let it dip, slowly.' },
      { name: 'Bird dog', seconds: 60, cue: 'Reach opposite arm and leg, hold for a breath, swap sides.' },
      rest(15),
      { name: 'Side plank, left', seconds: 30, cue: 'On your forearm, hips up. Knees down is fine.' },
      { name: 'Side plank, right', seconds: 30, cue: 'Same on the other side.' },
      rest(15),
      { name: 'Glute bridge hold', seconds: 45, cue: 'Hips up, squeeze and hold.' },
      { name: 'Dead bug', seconds: 60, cue: 'Slow and controlled, lower back stays down.' },
      rest(15),
      { name: 'Forearm plank', seconds: 40, cue: 'Long body, breathe steadily.' },
      { name: 'Child’s pose', seconds: 60, cue: 'Sit back on your heels, arms forward, relax.' },
      { name: 'Hip flexor stretch, left', seconds: 45, cue: 'Half kneeling, tuck the pelvis, lean forward gently.' },
      { name: 'Hip flexor stretch, right', seconds: 45, cue: 'Same on the other side.' },
      { name: 'Hamstring stretch', seconds: 60, cue: 'Lie on your back, one leg up, hold behind the thigh. Swap halfway.' },
      { name: 'Thread the needle', seconds: 60, cue: 'On hands and knees, slide one arm under the other. Swap halfway.' },
      { name: 'Lying twist', seconds: 60, cue: 'Knees to one side, look the other way. Swap halfway.' },
      { name: 'Rest and breathe', seconds: 60, cue: 'Lie flat, slow breaths in through the nose.' },
    ],
  },
  {
    id: 'wind-down',
    name: 'Evening stretch and wind-down',
    level: 'Beginner',
    focus: 'Flexibility',
    activityId: 'yoga',
    blurb: 'Ten minutes of gentle stretching to finish the day.',
    steps: [
      { name: 'Neck rolls', seconds: 60, cue: 'Slow half circles, ear towards shoulder. No full circles.' },
      { name: 'Shoulder rolls and chest opener', seconds: 60, cue: 'Roll the shoulders back, then clasp your hands behind you.' },
      { name: 'Standing side stretch', seconds: 60, cue: 'Reach one arm overhead and lean, then swap.' },
      { name: 'Forward fold', seconds: 60, cue: 'Soft knees, let your head hang heavy.' },
      { name: 'Low lunge, left', seconds: 45, cue: 'Back knee down, sink the hips forward.' },
      { name: 'Low lunge, right', seconds: 45, cue: 'Same on the other side.' },
      { name: 'Seated forward bend', seconds: 60, cue: 'Legs out, reach towards your toes without forcing it.' },
      { name: 'Figure four stretch', seconds: 60, cue: 'On your back, ankle over the opposite knee. Swap halfway.' },
      { name: 'Legs up the wall', seconds: 90, cue: 'Lie back with your legs up the wall and breathe slowly.' },
    ],
  },
];

export function workoutMinutes(w: Workout): number {
  return Math.round(w.steps.reduce((t, s) => t + s.seconds, 0) / 60);
}
