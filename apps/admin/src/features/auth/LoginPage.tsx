import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarCheck,
  ChartLineUp,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  LockKey,
  Scissors,
  ShieldCheck,
  Sparkle,
  Star,
  WarningCircle,
} from '@phosphor-icons/react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Input } from '../../components/ui/primitives';
import { adminApi } from '../../shared/api/adminApi';
import { useAdminAuthStore } from '../../shared/store/useAdminAuthStore';

const loginSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type LoginForm = z.infer<typeof loginSchema>;

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1400&q=80';

export function LoginPage() {
  const setSession = useAdminAuthStore((s) => s.setSession);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const loginMutation = useMutation({
    mutationFn: (values: LoginForm) =>
      adminApi.login(values.email, values.password),
    onSuccess: (data) => {
      setSession(data);
      toast.success(`Chào mừng trở lại, ${data.user.fullName}`);
    },
  });

  return (
    <div className="grid min-h-screen grid-cols-1 bg-atelier-bg lg:grid-cols-[1.12fr_1fr]">
      {/* Left Luxury Editorial Visual Panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#100f0e] p-12 text-stone-100 lg:flex">
        <img
          src={HERO_IMAGE}
          alt="Không gian Barber Shop cao cấp"
          className="absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-linear-to-t from-[#0d0c0b] via-[#0d0c0b]/75 to-[#0d0c0b]/40" />
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-amber-500/20 blur-3xl" />

        {/* Top Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-[#e2ab68] to-[#9b5b1d] font-display text-2xl font-bold text-stone-950 shadow-lg">
            B
          </div>
          <div>
            <div className="font-display text-2xl font-bold leading-none text-white">
              Bookly
            </div>
            <div className="mt-1 text-[10.5px] font-bold tracking-[0.18em] text-[#e2ab68] uppercase">
              Barber &amp; Salon Atelier
            </div>
          </div>
        </div>

        {/* Center Statement */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 max-w-lg"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2ab68]/35 bg-[#e2ab68]/15 px-3 py-1 text-xs font-semibold text-[#f1c992] backdrop-blur-xs">
            <Sparkle size={13} weight="fill" />
            Chuẩn vận hành SaaS như Fresha &amp; Squire
          </span>
          <h1 className="mt-5 font-display text-[42px] font-bold leading-[1.14] tracking-tight text-white">
            Điều phối từng chiếc ghế cắt với độ chính xác tuyệt đối.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-stone-300">
            Lịch hẹn đa chi nhánh, chống trùng lịch 3 lớp trên PostgreSQL, biểu
            đồ doanh thu trực quan và bảng giá linh hoạt cho từng thợ.
          </p>

          <div className="mt-7 grid grid-cols-3 gap-3">
            {[
              { label: 'Chống trùng lịch', value: '100%', icon: ShieldCheck },
              { label: 'Tầng cấu hình giá', value: '3 cấp', icon: Scissors },
              { label: 'Cập nhật tức thì', value: 'Real-time', icon: ChartLineUp },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-sm"
                >
                  <Icon size={18} weight="duotone" className="text-[#e2ab68]" />
                  <div className="mt-2 text-lg font-extrabold text-white">
                    {stat.value}
                  </div>
                  <div className="text-[11.5px] text-stone-400">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Bottom Glass Testimonial */}
        <div className="relative z-10 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md">
          <div className="mb-1.5 flex items-center gap-1 text-[#e2ab68]">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} size={13} weight="fill" />
            ))}
          </div>
          <p className="text-xs leading-relaxed text-stone-200">
            “Từ khi chuyển sang Bookly Atelier, tỷ lệ trùng lịch giờ cao điểm cuối
            tuần giảm về 0% và chủ tiệm nắm doanh thu từng chi nhánh chỉ trong 3 giây.”
          </p>
          <div className="mt-2 text-[11px] font-semibold text-stone-400">
            Trần Minh Quân — Founder, Classic Saigon Barber (Q1 &amp; Q7)
          </div>
        </div>
      </section>

      {/* Right Sign-in Form */}
      <section className="flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[430px] rounded-3xl border border-atelier-border bg-atelier-surface p-8 shadow-[0_18px_50px_-15px_rgba(20,18,15,0.12)]"
        >
          <div className="mb-6">
            <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
              BOOKLY ATELIER PORTAL
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-atelier-text">
              Đăng nhập Quản trị
            </h2>
            <p className="mt-1.5 text-sm text-atelier-muted">
              Cổng vận hành dành cho Chủ cửa hàng, Nhân viên &amp; System Admin
            </p>
          </div>

          {loginMutation.error ? (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              <WarningCircle size={18} weight="fill" className="shrink-0" />
              <span>{loginMutation.error.message}</span>
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit((values) => loginMutation.mutate(values))}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-bold text-atelier-text"
              >
                Email công việc
              </label>
              <div className="relative">
                <EnvelopeSimple
                  size={17}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-atelier-muted"
                />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="owner.barber@bookly.vn"
                  className="pl-10"
                  {...register('email')}
                />
              </div>
              {errors.email ? (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-bold text-atelier-text"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <LockKey
                  size={17}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-atelier-muted"
                />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu"
                  className="pr-10 pl-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-atelier-muted hover:text-atelier-text"
                >
                  {showPassword ? <EyeSlash size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password ? (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="mt-2 w-full"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? 'Đang xác thực...' : 'Đăng nhập vào Portal'}
              {!loginMutation.isPending ? (
                <ArrowRight size={16} weight="bold" />
              ) : null}
            </Button>
          </form>

          {import.meta.env.DEV ? (
            <div className="mt-6 border-t border-atelier-border pt-5">
              <div className="mb-2.5 text-[11px] font-bold tracking-wider text-atelier-muted uppercase">
                Tài khoản Dev mẫu (bấm để điền nhanh)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setValue('email', 'owner.barber@bookly.vn');
                    setValue('password', 'Owner1234!');
                  }}
                >
                  <Scissors size={14} weight="duotone" />
                  Owner
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setValue('email', 'staff.tuan@bookly.vn');
                    setValue('password', 'Staff1234!');
                  }}
                >
                  <CalendarCheck size={14} weight="duotone" />
                  Staff Q1
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setValue('email', 'admin@bookly.vn');
                    setValue('password', 'Admin1234!');
                  }}
                >
                  <ShieldCheck size={14} weight="duotone" />
                  Admin
                </Button>
              </div>
            </div>
          ) : null}
        </motion.div>
      </section>
    </div>
  );
}
