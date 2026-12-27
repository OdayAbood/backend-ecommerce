import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUserDto{
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    name: string;

    // IsEmail also guarantees a STRING: an object like {"$ne": null} is refused (NoSQL injection).
    @IsEmail()
    @MaxLength(254)
    email: string;

    @IsString()
    @MinLength(8)
    @MaxLength(128) // very long passwords would make hashing a denial of service
    password: string;
}

export class SignUserDto{
    @IsOptional()
    @IsString()
    @MaxLength(50)
    name?: string;

    @IsEmail()
    @MaxLength(254)
    email: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    password: string;
}
