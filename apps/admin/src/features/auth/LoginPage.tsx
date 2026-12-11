import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Alert,
  Card,
  Chip,
  Input,
  Label,
  Separator,
  Spinner,
} from '@heroui/react';
import { BusinessCategory } from '@bookly/shared-types';
import { toast } from 'sonner';
import { z } from 'zod';
import { BooklyLogo } from '../../components/ui/BooklyLogo';
import {
  ArrowRight,
  CalendarTick,
  Eye,
  EyeSlash,
  Key,
  ScanBarcode,
  ShieldTick,
  Sms,
  Star1,
  TrendUp,
} from '../../components/ui/Icons';
import { Button, DialogModal, SelectField } from '../../components/ui/primitives';
import { formatVnd } from '../../lib/utils';
import { adminApi } from '../../shared/api/adminApi';
import { useAdminAuthStore } from '../../shared/store/useAdminAuthStore';

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ACCOUNTS === 'true';

const DEMO_ACCOUNTS = [
  {
    label: 'Chủ Barber',
    sub: 'owner.barber@bookly.vn',
    email: 'owner.barber@bookly.vn',
    password: 'Owner1234!',
    tag: 'OWNER',
  },
  {
    label: 'Chủ Hair Salon',
    sub: 'owner.salon@bookly.vn',
    email: 'owner.salon@bookly.vn',
    password: 'Owner1234!',
    tag: 'OWNER',
  },
  {
    label: 'Chuyên viên',
    sub: 'staff.tuan@bookly.vn',
    email: 'staff.tuan@bookly.vn',
    password: 'Staff1234!',
    tag: 'STAFF',
  },
  {
    label: 'System Admin',
    sub: 'admin@bookly.vn',
    email: 'admin@bookly.vn',
    password: 'Admin1234!',
    tag: 'ADMIN',
  },
];

const SPARK_BARS = [42, 58, 49, 71, 64, 86, 94];

export function LoginPage() {
  const setSession = useAdminAuthStore((s) => s.setSession);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  const [registerOpen, setRegisterOpen] = useState(false);
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regBizName, setRegBizName] = useState('');
  const [regCategory, setRegCategory] = useState<BusinessCategory>(
    BusinessCategory.BARBER_SHOP,
  );

  const forgotMutation = useMutation({
    mutationFn: () => adminApi.forgotPassword(forgotEmail.trim()),
    onSuccess: (res) => {
      toast.success(res.message || 'Đã gửi mã OTP 6 số (xem log server dev)');
      setForgotStep('reset');
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Không thể gửi OTP'),
  });

  const resetPwdMutation = useMutation({
    mutationFn: () =>
      adminApi.resetPassword({
        email: forgotEmail.trim(),
        code: forgotOtp.trim(),
        newPassword: forgotNewPassword,
      }),
    onSuccess: () => {
      toast.success('Đặt lại mật khẩu thành công! Hãy đăng nhập ngay.');
      setForgotOpen(false);
      setForgotStep('request');
      setForgotOtp('');
      setForgotNewPassword('');
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : 'Mã OTP không hợp lệ hoặc đã hết hạn',
      ),
  });

  const registerPartnerMutation = useMutation({
    mutationFn: async () => {
      const auth = await adminApi.register({
        fullName: regFullName.trim(),
        email: regEmail.trim().toLowerCase(),
        phone: regPhone.trim() || undefined,
        password: regPassword,
      });
      setSession(auth);
      await adminApi.createBusiness({
        name: regBizName.trim(),
        category: regCategory,
        phone: regPhone.trim() || undefined,
        email: regEmail.trim().toLowerCase(),
      });
      const freshMe = await adminApi.getMe();
      setSession({ user: freshMe, tokens: auth.tokens });
      return freshMe;
    },
    onSuccess: (me) => {
      setRegisterOpen(false);
      toast.success(`Chào mừng đối tác ${me.fullName}! Cửa hàng đã sẵn sàng.`);
    },
    onError: (err) =>
      toast.error(
        err instanceof Error ? err.message : 'Không thể đăng ký cửa hàng mới',
      ),
  });

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'owner.barber@bookly.vn',
      password: 'Owner1234!',
    },
  });

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) =>
      adminApi.login(values.email.trim(), values.password),
    onSuccess: (data) => {
      setSession(data);
      toast.success(`Chào mừng ${data.user.fullName} quay trở lại`);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const fillDemo = (email: string, password: string) => {
    setValue('email', email, { shouldValidate: true, shouldDirty: true });
    setValue('password', password, { shouldValidate: true, shouldDirty: true });
    toast.info(`Đã điền tài khoản ${email}`);
  };

  return (
    <div className="bookly-shell-bg grid min-h-screen grid-cols-1 p-3 text-foreground lg:grid-cols-12 lg:p-4">
      {/* ====================================================================
          LEFT: Floating Spatial Glass Bento Showcase with Ambient Motion
         ==================================================================== */}
      <div className="bookly-bento-hero relative hidden flex-col justify-between overflow-hidden rounded-[32px] p-10 text-stone-100 lg:col-span-6 lg:flex xl:col-span-7 xl:p-12">
        <div
          aria-hidden="true"
          className="bookly-dot-grid pointer-events-none absolute inset-0 opacity-50"
        />

        {/* Brand Top Bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <BooklyLogo
              size={44}
              variant="obsidian"
              className="drop-shadow-[0_8px_20px_rgba(217,104,56,0.35)]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-extrabold tracking-tight text-white">
                  Bookly
                </span>
                <span className="rounded-md bg-[#D96838]/20 px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#F08A5D] uppercase">
                  STUDIO PRO
                </span>
              </div>
              <div className="text-xs text-stone-400">
                Nền tảng vận hành Salon &amp; Barber hiện đại
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-stone-200 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span>HeroUI v3 · Live PostgreSQL</span>
          </div>
        </motion.div>

        {/* Center Headline + Live Floating Bento Previews */}
        <div className="relative z-10 my-auto py-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="max-w-xl font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-white xl:text-[46px]">
              Điều hành lịch hẹn,{' '}
              <span className="bg-linear-to-r from-[#F59B6E] via-[#D96838] to-[#FBBF24] bg-clip-text text-transparent">
                đội ngũ &amp; doanh thu
              </span>{' '}
              trên một không gian duy nhất.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-stone-400">
              Lịch thợ trực quan theo khung giờ, check-in QR tức thì, chat 1-on-1
              cùng khách, gói liệu trình và phân tích doanh thu theo chi nhánh.
            </p>
          </motion.div>

          {/* Floating Frosted Glass Bento Grid Preview */}
          <div className="mt-8 grid max-w-2xl grid-cols-12 gap-3.5">
            {/* Mini Revenue Spark Bento */}
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="col-span-7 rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-stone-400">
                  Doanh thu tuần này
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-300">
                  <TrendUp size={11} color="currentColor" variant="Bold" />
                  +24.8%
                </span>
              </div>
              <div className="tabular-nums mt-2 font-display text-2xl font-extrabold text-white">
                {formatVnd(42_850_000)}
              </div>
              <div className="mt-4 flex h-12 items-end gap-2">
                {SPARK_BARS.map((h, i) => (
                  <motion.div
                    key={i}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      duration: 0.5,
                      delay: 0.18 + i * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex-1 origin-bottom rounded-t-md"
                    style={{
                      height: `${h}%`,
                      background:
                        i === SPARK_BARS.length - 1
                          ? 'linear-gradient(180deg, #F08A5D 0%, #D96838 100%)'
                          : 'rgba(255, 255, 255, 0.14)',
                    }}
                  />
                ))}
              </div>
            </motion.div>

            {/* Right Stacked Mini Cards */}
            <div className="col-span-5 flex flex-col gap-3.5">
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
                transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-xl"
              >
                <div className="flex items-center gap-2 text-[#F08A5D]">
                  <CalendarTick size={17} color="currentColor" variant="Bulk" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Đang phục vụ
                  </span>
                </div>
                <div className="mt-2 text-xs font-bold text-white">
                  Combo Skin Fade + Gội
                </div>
                <div className="mt-0.5 text-[11px] text-stone-400">
                  10:30 · Master Hoàng Nam
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
                transition={{ duration: 0.45, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-between rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3 backdrop-blur-xl"
              >
                <div className="flex items-center gap-2">
                  <Star1
                    size={18}
                    color="currentColor"
                    variant="Bold"
                    className="text-amber-400"
                  />
                  <div>
                    <div className="tabular-nums text-sm font-extrabold text-white">
                      4.9 / 5.0
                    </div>
                    <div className="text-[10.5px] text-stone-400">
                      Đánh giá xác thực
                    </div>
                  </div>
                </div>
                <ScanBarcode
                  size={20}
                  color="currentColor"
                  variant="Bulk"
                  className="text-stone-300"
                />
              </motion.div>
            </div>
          </div>
        </div>

        {/* Footer Trust Strip */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldTick
              size={15}
              color="currentColor"
              variant="Bulk"
              className="text-emerald-400"
            />
            Chống Double Booking 3 lớp · PostgreSQL GiST
          </span>
          <span>RBAC 2 tầng · Argon2id</span>
        </div>
      </div>

      {/* ====================================================================
          RIGHT: Clean Floating HeroUI v3 Sign-in Panel
         ==================================================================== */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-6 xl:col-span-5">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[430px]"
        >
          {/* Mobile Brand Header */}
          <div className="mb-7 flex items-center justify-center gap-3 lg:hidden">
            <BooklyLogo size={44} variant="obsidian" />
            <div>
              <div className="font-display text-2xl font-extrabold leading-none text-foreground">
                Bookly Pro
              </div>
              <div className="mt-1 text-[10.5px] font-bold tracking-[0.16em] text-accent uppercase">
                Partner Workspace
              </div>
            </div>
          </div>

          <Card className="rounded-[28px] border border-border/80 bg-surface p-7 shadow-[var(--overlay-shadow)] sm:p-8">
            <Card.Header className="p-0">
              <div className="mb-3">
                <Chip size="sm" variant="soft" color="accent" className="font-bold">
                  Cổng đối tác &amp; Quản trị
                </Chip>
              </div>
              <Card.Title className="font-display text-2xl font-extrabold tracking-tight text-foreground">
                Chào mừng trở lại
              </Card.Title>
              <Card.Description className="mt-1.5 text-sm text-muted">
                Đăng nhập để quản lý lịch hẹn, doanh thu và chi nhánh của bạn.
              </Card.Description>
            </Card.Header>

            <Card.Content className="p-0">
              {loginMutation.error ? (
                <Alert status="danger" className="mt-5 rounded-2xl">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Description className="text-xs font-medium">
                      {loginMutation.error.message}
                    </Alert.Description>
                  </Alert.Content>
                </Alert>
              ) : null}

              <form
                onSubmit={(e) => {
                  void handleSubmit((values) => loginMutation.mutate(values))(e);
                }}
                className="mt-6 space-y-4"
              >
                <div>
                  <Label
                    htmlFor="admin-login-email"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    Email công việc
                  </Label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 z-10 flex items-center justify-center text-muted">
                      <Sms size={16} color="currentColor" variant="Linear" />
                    </span>
                    <Controller
                      control={control}
                      name="email"
                      render={({ field }) => (
                        <Input
                          id="admin-login-email"
                          fullWidth
                          type="email"
                          autoComplete="email"
                          placeholder="owner.barber@bookly.vn"
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          onBlur={field.onBlur}
                          className="h-11 rounded-xl border border-border bg-field-background pr-3.5 pl-10 text-sm"
                        />
                      )}
                    />
                  </div>
                  {errors.email ? (
                    <p className="mt-1 text-xs text-danger">
                      {errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <Label
                    htmlFor="admin-login-password"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    Mật khẩu
                  </Label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 z-10 flex items-center justify-center text-muted">
                      <Key size={16} color="currentColor" variant="Linear" />
                    </span>
                    <Controller
                      control={control}
                      name="password"
                      render={({ field }) => (
                        <Input
                          id="admin-login-password"
                          fullWidth
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          onBlur={field.onBlur}
                          className="h-11 rounded-xl border border-border bg-field-background pr-11 pl-10 text-sm"
                        />
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeSlash size={17} color="currentColor" variant="Linear" />
                      ) : (
                        <Eye size={17} color="currentColor" variant="Linear" />
                      )}
                    </button>
                  </div>
                  {errors.password ? (
                    <p className="mt-1 text-xs text-danger">
                      {errors.password.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  variant="brand"
                  size="lg"
                  fullWidth
                  isLoading={loginMutation.isPending}
                  className="mt-2"
                >
                  {loginMutation.isPending ? (
                    <Spinner color="current" size="sm" />
                  ) : null}
                  <span>
                    {loginMutation.isPending
                      ? 'Đang xác thực...'
                      : 'Vào không gian làm việc'}
                  </span>
                  {!loginMutation.isPending ? (
                    <ArrowRight size={17} color="currentColor" variant="Linear" />
                  ) : null}
                </Button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('request');
                      setForgotOpen(true);
                    }}
                    className="font-semibold text-muted transition-colors hover:text-accent"
                  >
                    Quên mật khẩu?
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegisterOpen(true)}
                    className="font-semibold text-accent transition-colors hover:underline"
                  >
                    Đăng ký mở tiệm mới →
                  </button>
                </div>
              </form>

              {SHOW_DEMO_ACCOUNTS ? (
                <>
                  <Separator className="my-6" />

                  {/* Quick Dev Account Switcher (hidden automatically in production builds) */}
                  <div>
                    <div className="mb-2.5 text-[11px] font-bold tracking-wider text-muted uppercase">
                      Điền nhanh tài khoản trải nghiệm
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {DEMO_ACCOUNTS.map((acc) => (
                        <motion.button
                          key={acc.email}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => fillDemo(acc.email, acc.password)}
                          className="group rounded-2xl border border-border/80 bg-surface-secondary/60 px-3 py-2.5 text-left transition-colors hover:border-accent/50 hover:bg-accent/8"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-foreground">
                              {acc.label}
                            </span>
                            <span className="rounded bg-surface px-1.5 py-0.5 text-[9px] font-bold text-muted group-hover:text-accent">
                              {acc.tag}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-muted">
                            {acc.sub}
                          </div>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </Card.Content>
          </Card>
        </motion.div>
      </div>

      {/* Forgot Password OTP Modal */}
      <DialogModal
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        title="Khôi phục mật khẩu bằng mã OTP"
        description={
          forgotStep === 'request'
            ? 'Nhập email tài khoản quản trị để nhận mã xác thực OTP 6 chữ số.'
            : 'Nhập mã OTP 6 chữ số và mật khẩu mới cho tài khoản của bạn.'
        }
      >
        {forgotStep === 'request' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (forgotEmail.trim()) forgotMutation.mutate();
            }}
            className="space-y-4"
          >
            <Input
              fullWidth
              type="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="owner.barber@bookly.vn"
              className="h-11 rounded-xl border border-border bg-field-background px-3.5 text-sm"
              required
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setForgotOpen(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                variant="brand"
                disabled={!forgotEmail.trim() || forgotMutation.isPending}
              >
                {forgotMutation.isPending ? 'Đang gửi OTP...' : 'Gửi mã OTP'}
              </Button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resetPwdMutation.mutate();
            }}
            className="space-y-3.5"
          >
            <Input
              fullWidth
              value={forgotOtp}
              onChange={(e) => setForgotOtp(e.target.value)}
              placeholder="Mã OTP 6 chữ số"
              maxLength={6}
              className="h-11 rounded-xl border border-border bg-field-background px-3.5 font-mono text-sm tracking-widest"
              required
            />
            <Input
              fullWidth
              type="password"
              value={forgotNewPassword}
              onChange={(e) => setForgotNewPassword(e.target.value)}
              placeholder="Mật khẩu mới (tối thiểu 8 ký tự)"
              className="h-11 rounded-xl border border-border bg-field-background px-3.5 text-sm"
              required
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setForgotStep('request')}
              >
                Gửi lại mã
              </Button>
              <Button
                type="submit"
                variant="brand"
                disabled={
                  forgotOtp.length < 6 ||
                  forgotNewPassword.length < 8 ||
                  resetPwdMutation.isPending
                }
              >
                {resetPwdMutation.isPending
                  ? 'Đang đặt lại...'
                  : 'Đặt lại mật khẩu'}
              </Button>
            </div>
          </form>
        )}
      </DialogModal>

      {/* Register New Salon / Barber Partner Modal */}
      <DialogModal
        open={registerOpen}
        onOpenChange={setRegisterOpen}
        title="Đăng ký mở cửa hàng trên Bookly"
        description="Tạo tài khoản Chủ cửa hàng (OWNER) và khởi tạo ngay không gian quản trị cho tiệm của bạn."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            registerPartnerMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1 block text-xs font-semibold">
                Họ và tên chủ tiệm *
              </Label>
              <Input
                fullWidth
                value={regFullName}
                onChange={(e) => setRegFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="h-10 rounded-xl border border-border bg-field-background px-3 text-sm"
                required
              />
            </div>
            <div>
              <Label className="mb-1 block text-xs font-semibold">
                Số điện thoại
              </Label>
              <Input
                fullWidth
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="0909123456"
                className="h-10 rounded-xl border border-border bg-field-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1 block text-xs font-semibold">
                Email đăng nhập *
              </Label>
              <Input
                fullWidth
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="chu.tiem@example.com"
                className="h-10 rounded-xl border border-border bg-field-background px-3 text-sm"
                required
              />
            </div>
            <div>
              <Label className="mb-1 block text-xs font-semibold">
                Mật khẩu (≥ 8 ký tự) *
              </Label>
              <Input
                fullWidth
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 rounded-xl border border-border bg-field-background px-3 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1 block text-xs font-semibold">
                Tên Barber Shop / Salon *
              </Label>
              <Input
                fullWidth
                value={regBizName}
                onChange={(e) => setRegBizName(e.target.value)}
                placeholder="Saigon Gentleman Barber"
                className="h-10 rounded-xl border border-border bg-field-background px-3 text-sm"
                required
              />
            </div>
            <div>
              <Label className="mb-1 block text-xs font-semibold">
                Loại hình
              </Label>
              <SelectField
                value={regCategory}
                onChange={(v) => setRegCategory(v as BusinessCategory)}
                options={[
                  {
                    value: BusinessCategory.BARBER_SHOP,
                    label: 'Barber Shop',
                  },
                  {
                    value: BusinessCategory.HAIR_SALON,
                    label: 'Hair Salon',
                  },
                  {
                    value: BusinessCategory.BOTH,
                    label: 'Cả Barber & Salon',
                  },
                ]}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRegisterOpen(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="brand"
              disabled={
                !regFullName.trim() ||
                !regEmail.trim() ||
                regPassword.length < 8 ||
                !regBizName.trim() ||
                registerPartnerMutation.isPending
              }
            >
              {registerPartnerMutation.isPending
                ? 'Đang khởi tạo...'
                : 'Tạo cửa hàng & Bắt đầu'}
            </Button>
          </div>
        </form>
      </DialogModal>
    </div>
  );
}
