import { Router } from 'express';
import { userController } from './user.controller';
import validateRequest from '../../middleware/validateRequest';
import { userValidation } from './user.validation';
import auth from '../../middleware/auth';
import { USER_ROLE } from './user.constants';
import parseData from '../../middleware/parseData';
import multer, { memoryStorage } from 'multer';
import { authLimiter } from '../../middleware/rateLimiter';

const router = Router();
const upload = multer({ storage: memoryStorage() });

router.post(
  '/',
  auth(USER_ROLE.admin),
  validateRequest(userValidation?.guestValidationSchema),
  userController.createUser,
);
router.post(
  '/create-staff',
  auth(USER_ROLE.admin),
  validateRequest(userValidation?.createAddStaffValidationSchema),
  userController.createStaff,
);

// --------------------- user sign up for first time entry ---------------------
router.patch(
  '/register',
  upload.single('profile'),
  parseData(),
  authLimiter, // after parsing, so the limit is keyed by email
  validateRequest(userValidation?.userRegisterValidationSchema),
  userController.userRegister,
);

router.patch(
  '/scan-qrcode',
  auth(USER_ROLE.staff, USER_ROLE.admin),
  validateRequest(userValidation?.userQrCodeSCanValidationSchema),
  userController.qrCodeScan,
);

// -----------------------------------------------------------------------------------

router.patch(
  '/update-my-profile',
  auth(
    USER_ROLE.admin,
    USER_ROLE.sub_admin,
    USER_ROLE.super_admin,
    USER_ROLE.user,
    USER_ROLE.faculty,
    USER_ROLE.student,
    USER_ROLE.staff,
  ),
  upload.single('profile'),
  parseData(),
  userController.updateMyProfile,
);

router.patch(
  '/:id',
  auth(USER_ROLE.admin, USER_ROLE.sub_admin, USER_ROLE.super_admin),
  upload.single('profile'),
  parseData(),
  userController.updateUser,
);

router.delete(
  '/delete-my-account',
  auth(
    USER_ROLE.admin,
    USER_ROLE.sub_admin,
    USER_ROLE.super_admin,
    USER_ROLE.user,
    USER_ROLE.faculty,
    USER_ROLE.student,
  ),
  userController.deleteMYAccount,
);
router.delete(
  '/:id',
  auth(USER_ROLE.admin, USER_ROLE.sub_admin, USER_ROLE.super_admin),
  userController.deleteUser,
);

router.get(
  '/my-profile',
  auth(
    USER_ROLE.admin,
    USER_ROLE.sub_admin,
    USER_ROLE.super_admin,
    USER_ROLE.user,
    USER_ROLE.faculty,
    USER_ROLE.student,
    USER_ROLE.staff,
  ),
  userController.getMyProfile,
);

router.get(
  '/attendance-stats',
  auth(
    USER_ROLE.admin,
    USER_ROLE.sub_admin,
    USER_ROLE.super_admin,
    USER_ROLE.staff,
  ),
  userController.getUserAttendanceStats,
);

router.get('/', auth(USER_ROLE.admin), userController.getAllUser);
router.get('/users/staff', auth(USER_ROLE.admin), userController.getAllStaff);

router.get(
  '/:id',
  auth(
    USER_ROLE.admin,
    USER_ROLE.sub_admin,
    USER_ROLE.super_admin,
    USER_ROLE.staff,
  ),
  userController.getUserById,
);

export const userRoutes = router;
