import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @IsString({ message: 'Password must be a string' })
  @IsNotEmpty({ message: 'Password is required' })
  password!: string;

  @IsOptional()
  @IsString({ message: 'userId must be a string' })
  userId?: string;
}

export class RequestPasswordResetDto {
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @IsOptional()
  @IsString({ message: 'userId must be a string' })
  userId?: string;
}

export class VerifyPasswordResetDto {
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @IsString({ message: 'Verification code must be a string' })
  @Matches(/^\d{6}$/, { message: 'Verification code must be 6 digits' })
  code!: string;

  @IsOptional()
  @IsString({ message: 'userId must be a string' })
  userId?: string;
}

export class ResetPasswordDto {
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @IsString({ message: 'Verification code must be a string' })
  @Matches(/^\d{6}$/, { message: 'Verification code must be 6 digits' })
  code!: string;

  @IsString({ message: 'New password must be a string' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128, { message: 'Password must not exceed 128 characters' })
  newPassword!: string;

  @IsOptional()
  @IsString({ message: 'userId must be a string' })
  userId?: string;
}
