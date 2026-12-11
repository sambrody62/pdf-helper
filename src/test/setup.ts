import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

afterEach(cleanup)

// The full suite runs ~50 jsdom files at once; 1s waits time out on a busy machine.
configure({ asyncUtilTimeout: 3000 })
