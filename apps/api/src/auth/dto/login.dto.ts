
import type { LoginInput } from "@supabolt/types";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";


export class LoginDto implements LoginInput {
    @IsNotEmpty()
    @IsEmail()
    email: string;

    @IsNotEmpty()
    @IsString()
    password: string;

}