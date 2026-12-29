import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const STATE_COMMITTEE = [
  { order: 1, name: "Hareesh Kumar K", position: "State President", photoUrl: "/uploads/bearers/state-1.jpg" },
  { order: 2, name: "Afin J Vincent", position: "State General Secretary", photoUrl: "/uploads/bearers/state-2.jpg" },
  { order: 3, name: "Abdul Rahman S", position: "State Treasurer", photoUrl: "/uploads/bearers/state-3.jpg" },
  { order: 4, name: "Navas Ismail", position: "State Complaint Cell Chairman", photoUrl: "/uploads/bearers/state-4.jpg" },
  { order: 5, name: "Musthapha Kuzhichalil", position: "State Snehasparsham Chairman", photoUrl: "/uploads/bearers/state-5.jpg" },
  { order: 6, name: "Aneeshkumar P V", position: "State Vice President (Management)", photoUrl: "/uploads/bearers/state-6.jpg" },
  { order: 7, name: "Biju Mathew", position: "State Vice President (Training)", photoUrl: "/uploads/bearers/state-7.jpg" },
  { order: 8, name: "Suresh Babu S", position: "State PRO", photoUrl: "/uploads/bearers/state-8.jpg" },
  { order: 9, name: "Jolly John", position: "Chairman (Vendor Management)", photoUrl: "/uploads/bearers/state-9.jpg" },
  { order: 10, name: "Paulson K R", position: "Editor", photoUrl: "/uploads/bearers/state-10.jpg" },
  { order: 11, name: "Shibu Thomas", position: "IT Shoppe Promoter", photoUrl: "/uploads/bearers/state-11.jpg" },
  { order: 12, name: "C Ranjith", position: "State Zone President", photoUrl: "/uploads/bearers/state-12.jpg" },
  { order: 13, name: "Sulfeker Mon", position: "State Zone President", photoUrl: "/uploads/bearers/state-13.jpg" },
  { order: 14, name: "Lyjo Joseph", position: "State Zone President", photoUrl: "/uploads/bearers/state-14.jpg" },
  { order: 15, name: "Suresh Kumar M N", position: "State Zone President", photoUrl: "/uploads/bearers/state-15.jpg" },
  { order: 16, name: "Sujesh Babu", position: "State Zone Secretary", photoUrl: "/uploads/bearers/state-16.jpg" },
  { order: 17, name: "Binjo Joseph", position: "State Zone Secretary", photoUrl: "/uploads/bearers/state-17.jpg" },
  { order: 18, name: "Vincent Abraham", position: "State Zone Secretary", photoUrl: "/uploads/bearers/state-18.jpg" },
  { order: 19, name: "Arun E M", position: "State Zone Secretary", photoUrl: "/uploads/bearers/state-19.jpg" },
  { order: 20, name: "Lenin Paily", position: "State IT SHOPPE Co Ordinator", photoUrl: "/uploads/bearers/state-20.jpg" },
  { order: 21, name: "Sadiq A", position: "Accounts Support", photoUrl: "/uploads/bearers/state-21.jpg" },
  { order: 22, name: "Adv. Ravikrishnan P R", position: "President AKITDCS", photoUrl: "/uploads/bearers/state-22.jpg" },
  { order: 23, name: "Prakash Namboothiri U", position: "Honorary Secretary AKITDCS", photoUrl: "/uploads/bearers/state-23.jpg" },
];

async function main() {
  const deleted = await prisma.officeBearer.deleteMany({
    where: { level: "STATE" },
  });
  console.log("Deleted existing STATE bearers:", deleted.count);

  const created = await prisma.officeBearer.createMany({
    data: STATE_COMMITTEE.map((m) => ({
      name: m.name,
      position: m.position,
      level: "STATE",
      photoUrl: m.photoUrl,
      order: m.order,
    })),
  });
  console.log("Inserted STATE bearers:", created.count);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
