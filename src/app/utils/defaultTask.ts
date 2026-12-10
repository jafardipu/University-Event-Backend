import config from '../config';
import { USER_ROLE } from '../modules/user/user.constants';
import { User } from '../modules/user/user.models';

// Older databases have a "seat_1" unique index that also counts empty seats,
// so only one user without a seat (e.g. one staff member) could exist.
// Replace it with the partial index declared in the user schema.
async function migrateSeatIndex() {
  try {
    const indexes = await User.collection.indexes();
    const seatIndex = indexes.find(i => i.name === 'seat_1');
    if (seatIndex && !seatIndex.partialFilterExpression) {
      await User.collection.dropIndex('seat_1');
      console.log('Dropped old seat_1 index');
    }
    await User.updateMany({ seat: null }, { $unset: { seat: '' } });
    await User.syncIndexes();
  } catch (err) {
    console.error('Seat index migration failed:', err);
  }
}

async function seedUser(role: string, email?: string, password?: string) {
  const exists = await User.findOne({ role });
  if (exists) return;
  if (!email || !password) {
    console.warn(
      `No ${role} account exists. Set SEED_${role.toUpperCase()}_EMAIL and SEED_${role.toUpperCase()}_PASSWORD to create one on start.`,
    );
    return;
  }
  await User.create({
    name: role === USER_ROLE.admin ? 'Administrator' : 'Staff',
    email,
    password,
    role,
    verification: { otp: '0', status: true },
  });
  console.log(`Created initial ${role} account: ${email}`);
}

export async function defaultTask() {
  await migrateSeatIndex();
  try {
    await seedUser(
      USER_ROLE.admin,
      config.seed.admin_email,
      config.seed.admin_password,
    );
    await seedUser(
      USER_ROLE.staff,
      config.seed.staff_email,
      config.seed.staff_password,
    );
  } catch (err) {
    console.error('Initial account creation failed:', err);
  }
}
