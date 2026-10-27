import { Injectable } from "@nestjs/common";
import { DrizzleService } from "../db/drizzle.service.js";
import { ConfigService } from "@nestjs/config";
import { JwtService } from '@nestjs/jwt';
import type { Response } from "express";
import { COOKIE_KEYS } from "@supabolt/constants";
import { randomBytes } from "crypto";
import slugify from "slugify";

@Injectable()
export class AuthService {

    constructor(
        private drizzle: DrizzleService,
        private jwtService: JwtService,
        private configService: ConfigService
    ) { }

    setTokenCookies(
        res: Response,
        tokens: { accessToken: string; refreshToken: string },
    ) {
        const isProduction = this.configService.get('NODE_ENV') === 'production';

        res.cookie(COOKIE_KEYS.ACCESS_TOKEN, tokens.accessToken, {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            maxAge: 15 * 60 * 1000,
        });

        res.cookie(COOKIE_KEYS.REFRESH_TOKEN, tokens.refreshToken, {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
    }


    clearTokenCookies(res: Response) {
        res.clearCookie(COOKIE_KEYS.ACCESS_TOKEN);
        res.clearCookie(COOKIE_KEYS.REFRESH_TOKEN);
    }

    private generateOrgSlug(name: string): string {
        const base = slugify(`${name}-org`, { lower: true, strict: true });
        const suffix = randomBytes(3).toString('hex');
        return `${base}-${suffix}`;
    }

    private signTokens(userId: string, email: string) {
        const payload = { sub: userId, email };

        const accessToken = this.jwtService.sign(payload, {
            secret: this.configService.get('JWT_ACCESS_SECRET'),
            expiresIn: this.configService.get('JWT_ACCESS_EXPIRES_IN'),
        });

        const refreshToken = this.jwtService.sign(payload, {
            secret: this.configService.get('JWT_REFRESH_SECRET'),
            expiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN'),
        });

        return { accessToken, refreshToken };
    }


}