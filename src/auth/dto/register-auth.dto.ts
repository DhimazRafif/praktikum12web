import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';

export class ResgisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
