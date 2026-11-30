import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../common/enums';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  findAll() {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  /** Limited list (id + name only) used by the "assignee" dropdown. */
  async findAssignees() {
    const users = await this.repo.find({ select: { id: true, name: true }, order: { name: 'ASC' } });
    return users.map((u) => ({ id: u.id, name: u.name }));
  }

  findById(id: number) {
    return this.repo.findOne({ where: { id } });
  }

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email } });
  }

  /** Only the login flow loads the password hash. */
  findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  create(data: { name: string; email: string; passwordHash: string; role?: Role }) {
    return this.repo.save(this.repo.create(data));
  }

  async updateRole(id: number, role: Role) {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    user.role = role;
    return this.repo.save(user);
  }
}
