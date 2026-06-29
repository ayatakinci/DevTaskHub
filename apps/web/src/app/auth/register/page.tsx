'use client';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRegister } from '@/hooks/useAuth';

const schema = z.object({
  firstName: z.string().min(1, 'First name required').max(60),
  lastName: z.string().min(1, 'Last name required').max(60),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});
type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const register_ = useRegister();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Create your account</h1>
          <p className="text-sm text-gray-500 mt-1">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-brand-500 hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>

        <form
          onSubmit={handleSubmit((values) => register_.mutate(values))}
          className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 space-y-5"
        >
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First name"
              placeholder="John"
              autoComplete="given-name"
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <Input
              label="Last name"
              placeholder="Doe"
              autoComplete="family-name"
              error={errors.lastName?.message}
              {...register('lastName')}
            />
          </div>

          <Input
            label="Work email"
            type="email"
            placeholder="you@company.com"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type="password"
            placeholder="Min. 8 characters"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />

          {register_.error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
              {(register_.error as any)?.response?.data?.error ?? 'Registration failed'}
            </p>
          )}

          <Button type="submit" className="w-full" size="lg" loading={register_.isPending}>
            Create account
          </Button>

          <p className="text-xs text-center text-gray-400">
            By creating an account you agree to our Terms of Service and Privacy Policy.
          </p>
        </form>
      </div>
    </div>
  );
}
