import {
  Card, Col, Divider, Row, Table, Tag, Typography
} from 'antd';
import React from 'react';
import MainLayout from '../components/layout';

const {
  Title, Paragraph, Text
} = Typography;

const module1Rows = [
  {
    key: '1',
    topic: 'Nature of complexity',
    meaning: 'Booking involves dates, room types, rates, availability, payments and cancellations all at once',
    where: 'Reservation workflow'
  },
  {
    key: '2',
    topic: 'Symptoms of complexity',
    meaning: 'Change amplification, cognitive load, unknown unknowns',
    where: 'Pricing and availability changes touching many files'
  },
  {
    key: '3',
    topic: 'Causes of complexity',
    meaning: 'Dependencies and obscurity',
    where: 'Cross-module calls, unclear names, hidden assumptions'
  },
  {
    key: '4',
    topic: 'Tactical vs strategic programming',
    meaning: 'Invest a little extra in design in every feature instead of quick patches',
    where: 'Every feature branch and PR'
  },
  {
    key: '5',
    topic: 'How much to invest?',
    meaning: 'Small, continuous design effort (about 10-20% of time)',
    where: 'Sprint planning, design reviews'
  },
  {
    key: '6',
    topic: 'Clean code vs bad code',
    meaning: 'Readable, small, single-purpose code',
    where: 'Coding standards and code reviews'
  },
  {
    key: '7',
    topic: 'The cost of owning a mess',
    meaning: 'Overbooking bugs and fragile billing are expensive to fix later',
    where: 'Why we avoid shortcuts in booking logic'
  }
];

const module2Rows = [
  {
    key: '1',
    topic: 'Defining interfaces',
    application: 'Every module exposes a small, documented public interface',
    example: 'ReservationService.reserve(), modify(), cancel()'
  },
  {
    key: '2',
    topic: 'Abstraction',
    application: 'Callers see what a module does, not how',
    example: 'Book a room without knowing the DB schema'
  },
  {
    key: '3',
    topic: 'Deep vs shallow modules',
    application: 'Prefer modules with simple interfaces and rich functionality',
    example: 'One reserve() hides availability, pricing, locking'
  },
  {
    key: '4',
    topic: 'Information hiding',
    application: 'Design decisions kept inside one module',
    example: 'Rate calculation and storage format hidden'
  },
  {
    key: '5',
    topic: 'Information leakage',
    application: 'Avoid the same knowledge in two modules',
    example: 'Date-overlap logic only in AvailabilityService'
  },
  {
    key: '6',
    topic: 'Temporal decomposition',
    application: 'Do not split code by order of execution',
    example: 'No separate ReadStep / ValidateStep / WriteStep classes'
  },
  {
    key: '7',
    topic: 'Functions: one level of abstraction',
    application: 'Each function works at a single level',
    example: 'reserve() calls validate, price, save, notify'
  },
  {
    key: '8',
    topic: 'Function args, no side effects, CQS',
    application: 'Few arguments, queries never modify state',
    example: 'isAvailable() is a query; reserve() / cancel() are commands'
  }
];

const module3Rows = [
  {
    key: '1',
    topic: 'General-purpose modules',
    application: 'Reusable building blocks with simple, general interfaces',
    example: 'Generic Repository, DateRange, Money, Logger'
  },
  {
    key: '2',
    topic: 'Generality and information hiding',
    application: 'Interface general enough for many uses; details hidden',
    example: 'DateRange.overlaps() used by booking and availability'
  },
  {
    key: '3',
    topic: 'Pass-through methods',
    application: 'Avoid methods that only forward a call',
    example: 'RoomInventoryService & GuestService enforce domain invariants'
  },
  {
    key: '4',
    topic: 'Interface duplication',
    application: 'One method per capability, not many near-copies',
    example: 'Single search(criteria) instead of searchByDate, searchByType...'
  },
  {
    key: '5',
    topic: 'Decorators',
    application: 'Add behaviour without bloating the core class',
    example: 'LoggingRepositoryDecorator / CachingRepositoryDecorator'
  },
  {
    key: '6',
    topic: 'Interface vs implementation',
    application: 'Public contract separate from internals',
    example: 'PaymentGateway interface, MockPaymentGateway & RealPaymentGateway'
  },
  {
    key: '7',
    topic: 'Configuration parameters',
    application: 'Reduce complexity with sensible defaults',
    example: 'checkInTime, checkOutTime, taxRate, cancellationWindowHours'
  }
];

const architectureLayers = [
  {
    layer: 'Presentation Layer',
    details: 'Web UI / Staff & Admin Dashboard (Next.js & React)',
    color: 'blue'
  },
  {
    layer: 'Application / Service Layer',
    details: 'ReservationService, BillingService, GuestService, RoomInventoryService, AvailabilityService, PricingService, AuthService, NotificationService',
    color: 'geekblue'
  },
  {
    layer: 'Domain Layer',
    details: 'Reservation, Room, Guest, Invoice, PricingPolicy, CancellationPolicy, PaymentGateway',
    color: 'cyan'
  },
  {
    layer: 'Persistence Layer',
    details: 'Repositories: ReservationRepository, RoomRepository, GuestRepository + Caching/Logging Decorators',
    color: 'purple'
  },
  {
    layer: 'Database',
    details: 'MongoDB / Offline In-Memory Demo Store (rooms, guests, reservations, reviews)',
    color: 'green'
  }
];

const eightModules = [
  { name: 'Auth', methods: 'login, role check (Guest, Front-desk staff, Admin)' },
  { name: 'Guest', methods: 'create, find, update' },
  { name: 'Room Inventory', methods: 'list, status, rate' },
  { name: 'Availability', methods: 'isAvailable, findFree' },
  { name: 'Reservation (Core)', methods: 'reserve, modify, cancel, get, isAvailable' },
  { name: 'Pricing', methods: 'quote(stay)' },
  { name: 'Billing', methods: 'invoice, pay' },
  { name: 'Notification', methods: 'send(event)' }
];

const traceabilityRows = [
  {
    key: '1',
    module: 'Module 1',
    topics: 'Nature, symptoms and causes of complexity; tactical vs strategic programming; investment; clean vs bad code; cost of a mess',
    reference: 'Ousterhout Ch. 1, 2; Martin Ch. 1'
  },
  {
    key: '2',
    module: 'Module 2',
    topics: 'Interfaces; abstraction; deep vs shallow; information hiding and leakage; temporal decomposition; function-level abstraction, arguments, side effects, CQS',
    reference: 'Ousterhout Ch. 3, 4, 5; Martin Ch. 3'
  },
  {
    key: '3',
    module: 'Module 3',
    topics: 'General-purpose modules; generality and hiding; pass-through methods; interface duplication; decorators; interface vs implementation; config parameters; better together or apart; splitting and joining',
    reference: 'Ousterhout Ch. 6, 7, 8, 9'
  }
];

function DesignPage() {
  return (
    <MainLayout title='Hotel Reservation System ― SDS Design & Syllabus (CS305A)'>
      <div style={{ maxWidth: '1140px', margin: '0 auto', padding: '32px 20px' }}>
        <Card
          style={{
            background: '#0f2942',
            color: '#fff',
            marginBottom: '24px',
            borderRadius: '8px'
          }}
        >
          <Text style={{ color: '#f5a623', fontWeight: 700, letterSpacing: '0.06em' }}>
            SOFTWARE DESIGN STUDIO | CS305A | SEMESTER V | AEC
          </Text>
          <Title level={2} style={{ color: '#fff', marginTop: '8px', marginBottom: '4px' }}>
            Hotel Reservation System
          </Title>
          <Paragraph style={{ color: '#d9e6f2', marginBottom: '12px' }}>
            Applying design principles from Modules 1, 2 and 3 — Search rooms, book, modify,
            cancel, check-in / check-out, bill and pay. Roles: Guest, Front-desk staff, Admin.
          </Paragraph>
          <div style={{ marginBottom: '10px' }}>
            {['Ansika Singh', 'Bishnu Kumar Sardar', 'Kushal S', 'Haricharan'].map((member) => (
              <Tag key={member} color='cyan' style={{ marginBottom: '6px' }}>
                {member}
              </Tag>
            ))}
          </div>
          <Text style={{ color: '#b7cde0', fontSize: '13px' }}>
            Dept. of Information Science &amp; Engineering | Cambridge Institute of Technology, K.R. Puram, Bengaluru
          </Text>
        </Card>

        <Title level={3}>System Architecture &amp; Design Rules</Title>
        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col xs={24} md={15}>
            <Card title='5-Layer Architecture' size='small'>
              {architectureLayers.map((item) => (
                <div
                  key={item.layer}
                  style={{
                    padding: '10px 12px',
                    marginBottom: '8px',
                    border: '1px solid #e6edf5',
                    borderRadius: '6px'
                  }}
                >
                  <Tag color={item.color}>{item.layer}</Tag>
                  <Text style={{ display: 'block', marginTop: '4px' }}>{item.details}</Text>
                </div>
              ))}
            </Card>
          </Col>
          <Col xs={24} md={9}>
            <Card title='Design Rules & Course Outcomes' size='small'>
              <ul>
                <li>Each layer depends only on the layer below</li>
                <li>Layers talk through interfaces, not implementations</li>
                <li>Business rules live in the domain, not the UI</li>
                <li>Cross-cutting needs (logging, config) are separate general-purpose modules</li>
              </ul>
              <Divider />
              <Text strong>Course Outcomes Addressed:</Text>
              <div style={{ marginTop: '8px' }}>
                <Tag color='blue'>CO1: sources of complexity</Tag>
                <Tag color='green'>CO2: modular software</Tag>
                <Tag color='purple'>CO3: information hiding &amp; generalization</Tag>
                <Tag color='gold'>CO4: general-purpose vs special-purpose code</Tag>
              </div>
            </Card>
          </Col>
        </Row>

        <Title level={3}>Module 1: Complexity in Software</Title>
        <Table
          dataSource={module1Rows}
          pagination={false}
          bordered
          size='small'
          style={{ marginBottom: '24px' }}
          columns={[
            { title: 'Syllabus topic', dataIndex: 'topic', key: 'topic' },
            { title: 'What it means for our project', dataIndex: 'meaning', key: 'meaning' },
            { title: 'Where it shows up', dataIndex: 'where', key: 'where' }
          ]}
        />

        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col xs={24} md={12}>
            <Card title='Tactical Approach (Avoided)' size='small' headStyle={{ background: '#fff1f0' }}>
              <ul>
                <li>Hard-code room prices inside the booking screen</li>
                <li>Copy-paste availability checks into booking, modify and cancel</li>
                <li>Let UI code talk directly to the database</li>
                <li>Add flags like isSpecialCase to patch each new rule</li>
                <li>Result: change amplification, overbooking bugs, hard to test</li>
              </ul>
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card title='Strategic Approach (Our Choice)' size='small' headStyle={{ background: '#f6ffed' }}>
              <ul>
                <li>One PricingPolicy module owns all rate rules</li>
                <li>One AvailabilityService answers every availability question</li>
                <li>UI talks only to service interfaces; database hidden behind repositories</li>
                <li>New rules (seasonal, weekend, discount) added without touching callers</li>
                <li>Result: low change amplification, testable, easy to review</li>
              </ul>
            </Card>
          </Col>
        </Row>

        <Title level={3}>Module 2: Modular Design &amp; 8-Module Decomposition</Title>
        <Row gutter={[12, 12]} style={{ marginBottom: '16px' }}>
          {eightModules.map((mod) => (
            <Col xs={24} sm={12} md={6} key={mod.name}>
              <Card size='small' title={mod.name}>
                <Text type='secondary'>{mod.methods}</Text>
              </Card>
            </Col>
          ))}
        </Row>

        <Table
          dataSource={module2Rows}
          pagination={false}
          bordered
          size='small'
          style={{ marginBottom: '24px' }}
          columns={[
            { title: 'Syllabus topic', dataIndex: 'topic', key: 'topic' },
            { title: 'Application in Hotel Reservation System', dataIndex: 'application', key: 'application' },
            { title: 'Example', dataIndex: 'example', key: 'example' }
          ]}
        />

        <Title level={3}>Module 3: General-Purpose Modules &amp; Better Together or Apart</Title>
        <Table
          dataSource={module3Rows}
          pagination={false}
          bordered
          size='small'
          style={{ marginBottom: '24px' }}
          columns={[
            { title: 'Syllabus topic', dataIndex: 'topic', key: 'topic' },
            { title: 'Application in Hotel Reservation System', dataIndex: 'application', key: 'application' },
            { title: 'Example', dataIndex: 'example', key: 'example' }
          ]}
        />

        <Title level={3}>Topic Traceability (Modules 1 to 3)</Title>
        <Table
          dataSource={traceabilityRows}
          pagination={false}
          bordered
          size='small'
          columns={[
            { title: 'Module', dataIndex: 'module', key: 'module' },
            { title: 'Topics used in the repo', dataIndex: 'topics', key: 'topics' },
            { title: 'Textbook reference', dataIndex: 'reference', key: 'reference' }
          ]}
        />
      </div>
    </MainLayout>
  );
}

export default DesignPage;
