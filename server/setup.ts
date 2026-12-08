import { openStore } from './store.ts'

const store = openStore(process.env.DATABASE_PATH ?? 'data/planner.sqlite')
try {
  const reset = process.argv.includes('--reset-password')
  const password = reset
    ? store.resetOwnerPassword()
    : store.createOwner(process.env.PLANNER_TIME_ZONE ?? 'Asia/Kolkata')
  if (!password) {
    console.log(reset
      ? 'No owner account exists. Run npm run setup first.'
      : 'The owner account already exists. If you lost the password, run npm run reset-password.')
  } else {
    console.log('Copy the password below into the planner and save it in your password manager.')
    console.log(password)
  }
} finally {
  store.close()
}
