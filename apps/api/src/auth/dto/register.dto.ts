
import type { RegisterInput } from "@supabolt/types";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";


export class RegisterDto implements RegisterInput {
    @IsNotEmpty()
    @IsEmail()
    email: string;

    @IsNotEmpty()
    @IsString()
    password: string;

    @IsNotEmpty()
    @IsString()
    name: string;
}