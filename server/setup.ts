import { openStore } from './store.ts'

const store = openStore(process.env.DATABASE_PATH ?? 'data/planner.sqlite')
try {
  const password = store.createOwner(process.env.PLANNER_TIME_ZONE ?? 'Asia/Kolkata')
  if (!password) {
    console.log('The owner account already exists.')
  } else {
    console.log('Owner password. Save it in your password manager.')
    console.log(password)
  }
} finally {
  store.close()
}
