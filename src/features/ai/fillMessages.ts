// What Fill says in the live message and the Fill panel.

export const READING = 'Reading the form…'
export const FILLING = 'The AI is filling in your answers. This can take a minute…'
export const NOT_READY = 'The PDF is still opening. Try again in a moment.'
export const CANT_READ = 'We couldn’t read the boxes on this PDF. Try again, or tap the paper to add text.'
export const NO_BOXES = 'This PDF has no boxes to fill. Tap the paper to add text.'
export const PHOTO_ONLY = 'Fill can’t read a picture yet. Tap each line to type.'
export const OFFLINE = 'You’re offline. Filled what’s saved on this device.'
export const TWO_PEOPLE = 'Some boxes could be for you or for someone else, so we left them empty.'
export const NO_AI_WROTE = 'Filled what’s saved on this device. The AI didn’t fill the rest.'
export const NO_AI = 'The AI didn’t fill anything. Press Fill to try again.'
export const NOTHING_NEW = 'Nothing new to fill. Tap the paper to add more.'
export const UNDONE = 'Fill undone.'

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

export const allSet = (signed: boolean) => (signed ? 'All set. Send it when you’re ready.' : 'All set. Sign when you’re ready.')
export const toAnswer = (n: number) => `${plural(n, 'question', 'questions')} to answer, part by part.`
export const toCheck = (n: number) =>
  `Check ${plural(n, 'answer', 'answers')} we weren’t sure of. ${n === 1 ? 'It’s' : 'They’re'} marked on the paper.`
export const checkFirst = (n: number) => `${plural(n, 'answer', 'answers')} to check first.`
export const partDone = (n: number) => `Part ${n} done.`
export const leftForLater = (n: number) => `Done for now. ${plural(n, 'box is', 'boxes are')} left for later.`
