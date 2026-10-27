import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { DrizzleService } from "../db/drizzle.service.js";
import { ConfigService } from "@nestjs/config";
import { JwtService } from '@nestjs/jwt';
import type { Response } from "express";
import { COOKIE_KEYS } from "@supabolt/constants";
import { randomBytes } from "crypto";
import slugify from "slugify";
import { RegisterDto } from "./dto/register.dto.js";
import { users } from "../db/schema/users.js";
import { organizations, orgMembers } from "../db/schema/organizations.js";
import { eq } from "drizzle-orm";
import * as bcrypt from "bcrypt";
import { LoginDto } from "./dto/login.dto.js";
import { JwtPayload } from "@supabolt/types/index.js";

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


    async register(dto: RegisterDto) {
        const existing = await this.drizzle.db
            .select()
            .from(users)
            .where(eq(users.email, dto.email))
            .limit(1);

        if (existing.length > 0) {
            throw new ConflictException('Email already in use');
        }

        const passwordHash = await bcrypt.hash(dto.password, 12);

        const [user] = await this.drizzle.db
            .insert(users)
            .values({ email: dto.email, name: dto.name, passwordHash })
            .returning();

        const [org] = await this.drizzle.db
            .insert(organizations)
            .values({
                name: `${dto.name}'s Org`,
                slug: this.generateOrgSlug(dto.name),
            })
            .returning();

        await this.drizzle.db.insert(orgMembers).values({
            orgId: org.id,
            userId: user.id,
            role: 'admin',
        });

        return this.signTokens(user.id, user.email);
    }

    async login(dto: LoginDto) {
        const [user] = await this.drizzle.db
            .select()
            .from(users)
            .where(eq(users.email, dto.email))
            .limit(1);

        if (!user || !user.passwordHash) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
        if (!passwordMatch) {
            throw new UnauthorizedException('Invalid credentials');
        }

        return this.signTokens(user.id, user.email);
    }


    async refreshTokens(refreshToken: string) {
        try {
            const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
                secret: this.configService.get('JWT_REFRESH_SECRET'),
            });

            const [user] = await this.drizzle.db
                .select()
                .from(users)
                .where(eq(users.id, payload.sub))
                .limit(1);

            if (!user) throw new UnauthorizedException();

            return this.signTokens(user.id, user.email);
        } catch {
            throw new UnauthorizedException('Invalid refresh token');
        }
    }


    async handleOAuthUser(profile: {
        email: string;
        name: string;
        avatarUrl: string | null;
    }) {
        let [user] = await this.drizzle.db
            .select()
            .from(users)
            .where(eq(users.email, profile.email))
            .limit(1);

        if (!user) {
            const [newUser] = await this.drizzle.db
                .insert(users)
                .values({
                    email: profile.email,
                    name: profile.name,
                    avatarUrl: profile.avatarUrl,
                })
                .returning();

            user = newUser;

            const [org] = await this.drizzle.db
                .insert(organizations)
                .values({
                    name: `${profile.name}'s Org`,
                    slug: this.generateOrgSlug(profile.name),
                })
                .returning();

            await this.drizzle.db.insert(orgMembers).values({
                orgId: org.id,
                userId: user.id,
                role: 'admin',
            });
        }

        return this.signTokens(user.id, user.email);
    }



}