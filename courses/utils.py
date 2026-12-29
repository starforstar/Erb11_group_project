def course_is_open(course):
    return bool(course and course.is_active)